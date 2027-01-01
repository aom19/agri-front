import axios from 'axios'
import { useAuthStore } from '../store/auth.store'
import { useNotificationStore } from '../store/notification.store'
import { useConnectionStore } from '../store/connection.store'
import { isAccountDisabled, isNetworkError, isSessionRejected } from './network'

let inFlight: Promise<string> | null = null

const STORAGE_KEY = 'auth-storage'

/** Refresh token-ul salvat acum în browser, comun tuturor filelor. */
function storedRefreshToken(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw)?.state?.refreshToken ?? null) : null
  } catch {
    return null
  }
}

/** Un singur refresh odată în toate filele (Web Locks); fără suport, doar în fila curentă. */
function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  return locks ? locks.request('agri-auth-refresh', task) : task()
}

/**
 * Reîmprospătează sesiunea o singură dată, oricâte cereri o cer în același timp (T94).
 * Serverul rotește refresh token-ul la fiecare apel, deci două reîmprospătări paralele cu același
 * token se încurcă: în fila curentă pornirea aplicației și cererile cu 401 așteaptă aceeași
 * promisiune, iar între file un lacăt comun face ca a doua filă să preia sesiunea primei.
 *
 * Deconectarea are loc doar când serverul refuză sesiunea (T71) și doar dacă token-ul refuzat e
 * încă cel curent; fără semnal sau cu serverul căzut, sesiunea rămâne.
 */
export function refreshSession(): Promise<string> {
  if (inFlight) return inFlight
  const refreshToken = useAuthStore.getState().refreshToken
  if (!refreshToken) return Promise.reject(new Error('Fără sesiune'))

  inFlight = withCrossTabLock(async () => {
    // altă filă a reîmprospătat sesiunea cât am așteptat: o preluăm, fără încă un apel
    const latest = storedRefreshToken()
    if (latest && latest !== refreshToken) {
      await useAuthStore.persist.rehydrate()
      const { accessToken } = useAuthStore.getState()
      if (accessToken) return accessToken
    }
    return requestNewSession(refreshToken)
  }).finally(() => {
    inFlight = null
  })
  return inFlight
}

function requestNewSession(refreshToken: string): Promise<string> {
  return axios
    .post(`${import.meta.env.VITE_API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken })
    .then(
      (response) => {
        // delogat între timp: nu readucem sesiunea la viață
        if (useAuthStore.getState().refreshToken !== refreshToken) throw new Error('Logged out')
        const { access_token, refresh_token } = response.data
        useAuthStore.getState().setTokens(access_token, refresh_token)
        return access_token as string
      },
      (error) => {
        if (isSessionRejected(error)) {
          if (useAuthStore.getState().refreshToken === refreshToken) {
            const accountDisabled = isAccountDisabled(error)
            useAuthStore.getState().logout({ accountDisabled })
            // motivul dezactivării rămâne scris pe pagina de login (T112)
            if (!accountDisabled) {
              useNotificationStore
                .getState()
                .show('Sesiunea a expirat. Te-ai deconectat automat.', 'warning')
            }
          }
        } else if (isNetworkError(error)) {
          useConnectionStore.getState().setOnline(false)
        }
        throw error
      }
    )
}
