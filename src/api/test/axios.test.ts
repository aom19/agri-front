import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { api } from '../axios'
import { refreshSession } from '../session'
import { useAuthStore } from '../../store/auth.store'
import { useNotificationStore } from '../../store/notification.store'
import { useConnectionStore } from '../../store/connection.store'

/** Adaptor fals: prima cerere pentru un URL răspunde după scenariul dat, restul cu 200. */
function installAdapter(scenario: (config: InternalAxiosRequestConfig, attempt: number) => number) {
  const attempts = new Map<string, number>()
  const adapter = vi.fn(async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const key = config.url ?? ''
    const attempt = (attempts.get(key) ?? 0) + 1
    attempts.set(key, attempt)
    const status = scenario(config, attempt)
    const response: AxiosResponse = {
      data: { url: key, auth: config.headers.Authorization },
      status,
      statusText: '',
      headers: {},
      config,
    }
    if (status >= 400) {
      throw new AxiosError('Request failed', String(status), config, null, response)
    }
    return response
  })
  api.defaults.adapter = adapter
  return adapter
}

function httpError(status: number, data: unknown = {}) {
  return new AxiosError('Request failed', String(status), undefined, null, {
    status,
    data,
    statusText: '',
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  } as AxiosResponse)
}

describe('client axios', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, initialized: true })
    useNotificationStore.getState().close()
  })
  afterEach(() => vi.restoreAllMocks())

  it('adaugă header-ul Authorization doar când există token', async () => {
    installAdapter(() => 200)
    const anonymous = await api.get('/public')
    expect(anonymous.data.auth).toBeUndefined()

    useAuthStore.getState().setTokens('acc', 'ref')
    const authenticated = await api.get('/private')
    expect(authenticated.data.auth).toBe('Bearer acc')
  })

  it('nu încearcă refresh pentru rutele de autentificare sau alte erori decât 401', async () => {
    installAdapter((config) => (config.url === '/auth/login' ? 401 : 500))
    const post = vi.spyOn(axios, 'post')
    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ response: { status: 401 } })
    await expect(api.get('/machines')).rejects.toMatchObject({ response: { status: 500 } })
    expect(post).not.toHaveBeenCalled()
  })

  it('deloghează când primește 401 fără refresh token', async () => {
    useAuthStore.setState({ accessToken: 'acc', refreshToken: null })
    installAdapter(() => 401)
    await expect(api.get('/machines')).rejects.toBeInstanceOf(AxiosError)
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('reîmprospătează token-ul la 401 și reia cererea cu noul token', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    const adapter = installAdapter((_config, attempt) => (attempt === 1 ? 401 : 200))
    const post = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { access_token: 'nou', refresh_token: 'refresh-nou' },
    } as AxiosResponse)

    const response = await api.get('/machines')

    expect(post).toHaveBeenCalledWith('http://localhost:8080/api/auth/refresh', {
      refresh_token: 'refresh-vechi',
    })
    expect(response.data.auth).toBe('Bearer nou')
    expect(useAuthStore.getState().accessToken).toBe('nou')
    expect(adapter).toHaveBeenCalledTimes(2)
  })

  it('pune în coadă cererile concurente și face un singur refresh', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter((_config, attempt) => (attempt === 1 ? 401 : 200))
    const post = vi
      .spyOn(axios, 'post')
      .mockImplementation(
        () =>
          new Promise<AxiosResponse>((resolve) =>
            setTimeout(
              () => resolve({ data: { access_token: 'nou', refresh_token: 'r' } } as AxiosResponse),
              10
            )
          )
      )

    const [a, b] = await Promise.all([api.get('/machines'), api.get('/operators')])

    expect(post).toHaveBeenCalledTimes(1)
    expect(a.data.auth).toBe('Bearer nou')
    expect(b.data.auth).toBe('Bearer nou')
  })

  it('deloghează și anunță utilizatorul când serverul refuză refresh-ul (401)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter(() => 401)
    vi.spyOn(axios, 'post').mockRejectedValue(httpError(401))

    await expect(api.get('/machines')).rejects.toMatchObject({ response: { status: 401 } })
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useNotificationStore.getState()).toMatchObject({ open: true, severity: 'warning' })
  })

  it('spune că e dezactivat contul, nu că a expirat sesiunea (T112)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter(() => 401)
    vi.spyOn(axios, 'post').mockRejectedValue(httpError(401, { code: 'account_disabled' }))

    await expect(api.get('/machines')).rejects.toMatchObject({ response: { status: 401 } })
    expect(useAuthStore.getState()).toMatchObject({ accessToken: null, accountDisabled: true })
    expect(useNotificationStore.getState().open).toBe(false)

    // altcineva intră de pe același dispozitiv: motivul nu mai rămâne pe pagina de login
    useAuthStore.getState().setTokens('alt-cont', 'r')
    expect(useAuthStore.getState().accountDisabled).toBe(false)
  })

  it('fără semnal la refresh rămâne conectat și arată banda „Fără conexiune” (T71)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter((config) => (config.headers.Authorization === 'Bearer vechi' ? 401 : 200))
    vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'))

    await expect(api.get('/machines')).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(useAuthStore.getState()).toMatchObject({
      accessToken: 'vechi',
      refreshToken: 'refresh-vechi',
    })
    expect(useNotificationStore.getState().open).toBe(false)
    expect(useConnectionStore.getState().online).toBe(false)

    // la revenirea semnalului, următoarea cerere reîmprospătează sesiunea și reușește
    vi.spyOn(axios, 'post').mockResolvedValue({
      data: { access_token: 'nou', refresh_token: 'refresh-nou' },
    } as AxiosResponse)
    await expect(api.get('/operators')).resolves.toMatchObject({ data: { auth: 'Bearer nou' } })
    expect(useConnectionStore.getState().online).toBe(true)
  })

  it('nici un 500 la refresh nu deconectează', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter(() => 401)
    vi.spyOn(axios, 'post').mockRejectedValue(httpError(503))

    await expect(api.get('/machines')).rejects.toMatchObject({ response: { status: 503 } })
    expect(useAuthStore.getState().refreshToken).toBe('refresh-vechi')
  })

  it('nu readuce sesiunea când utilizatorul se deloghează în timpul refresh-ului', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter(() => 401)
    let finishRefresh: (value: AxiosResponse) => void = () => {}
    vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise<AxiosResponse>((resolve) => (finishRefresh = resolve))
    )

    const first = api.get('/machines')
    const queued = api.get('/operators')
    await new Promise((resolve) => setTimeout(resolve, 0))
    useAuthStore.getState().logout()
    finishRefresh({ data: { access_token: 'nou', refresh_token: 'r' } } as AxiosResponse)

    await expect(first).rejects.toThrow('Logged out')
    await expect(queued).rejects.toThrow('Logged out')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('o cerere cu un token deja înlocuit se reia cu cel nou, fără alt refresh (T94)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    // cererea pleacă cu token-ul vechi; până răspunde, sesiunea a fost reîmprospătată în altă parte
    installAdapter((config) => {
      if (config.headers.Authorization === 'Bearer vechi') {
        useAuthStore.getState().setTokens('nou', 'refresh-nou')
        return 401
      }
      return 200
    })
    const post = vi.spyOn(axios, 'post')

    const response = await api.get('/machines')

    expect(post).not.toHaveBeenCalled()
    expect(response.data.auth).toBe('Bearer nou')
  })

  it('pornirea aplicației și o cerere cu 401 împart aceeași reîmprospătare (T94)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    installAdapter((config) => (config.headers.Authorization === 'Bearer vechi' ? 401 : 200))
    const post = vi
      .spyOn(axios, 'post')
      .mockImplementation(
        () =>
          new Promise<AxiosResponse>((resolve) =>
            setTimeout(
              () =>
                resolve({ data: { access_token: 'nou', refresh_token: 'r2' } } as AxiosResponse),
              10
            )
          )
      )

    const [token, response] = await Promise.all([refreshSession(), api.get('/machines')])

    expect(post).toHaveBeenCalledTimes(1)
    expect(token).toBe('nou')
    expect(response.data.auth).toBe('Bearer nou')
    expect(useAuthStore.getState().refreshToken).toBe('r2')
  })

  it('un refresh refuzat pentru un token deja rotit nu deconectează (altă filă, T94)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    let rejectRefresh: (error: unknown) => void = () => {}
    vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise<AxiosResponse>((_resolve, reject) => (rejectRefresh = reject))
    )

    const pending = refreshSession()
    // între timp, altă filă a rotit sesiunea și starea a fost resincronizată
    useAuthStore.getState().setTokens('din-alta-fila', 'refresh-din-alta-fila')
    rejectRefresh(httpError(401))

    await expect(pending).rejects.toMatchObject({ response: { status: 401 } })
    expect(useAuthStore.getState().accessToken).toBe('din-alta-fila')
    expect(useNotificationStore.getState().open).toBe(false)
  })

  it('preia sesiunea reîmprospătată deja de altă filă, fără alt refresh (T94)', async () => {
    useAuthStore.getState().setTokens('vechi', 'refresh-vechi')
    // cealaltă filă a scris deja sesiunea nouă în browser; fila asta încă n-a aflat
    localStorage.setItem(
      'auth-storage',
      JSON.stringify({
        state: { accessToken: 'din-alta-fila', refreshToken: 'refresh-alta-fila', user: null },
        version: 0,
      })
    )
    installAdapter((config) => (config.headers.Authorization === 'Bearer vechi' ? 401 : 200))
    const post = vi.spyOn(axios, 'post')

    const response = await api.get('/machines')

    expect(post).not.toHaveBeenCalled()
    expect(response.data.auth).toBe('Bearer din-alta-fila')
    expect(useAuthStore.getState().refreshToken).toBe('refresh-alta-fila')
  })
})
