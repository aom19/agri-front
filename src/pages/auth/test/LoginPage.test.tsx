import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { authApi } from '../../../api/auth.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import LoginPage from '../LoginPage'

vi.mock('../../../api/auth.api')

// T67: în dezvoltare (testele rulează tot în modul dev), pagina are „Intră ca…” pentru conturile
// de test din agri-api/seeds/test_accounts.sql.
describe('LoginPage – conturi de test', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth(null)
    vi.mocked(authApi.login).mockResolvedValue({
      data: { access_token: 'a', refresh_token: 'r', must_change_password: false },
    } as never)
  })

  it('intră direct ca manager, cu parola conturilor de test', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' })

    expect(screen.getByText('Intră ca… (doar în dezvoltare)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Manager' }))

    await waitFor(() =>
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'manager@agrierp.test',
        password: 'AgriTest2026!',
      })
    )
  })

  it('are câte un buton pentru fiecare rol', () => {
    renderWithProviders(<LoginPage />, { route: '/login' })

    for (const name of [
      'Admin',
      'Manager',
      'Operator 1',
      'Operator 2',
      'Operator 3',
      'Operator telefon',
      'Viewer',
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })
})

// T68: același câmp primește e-mailul sau, pentru operatorii fără e-mail, telefonul.
describe('LoginPage – e-mail sau telefon', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth(null)
    vi.mocked(authApi.login).mockResolvedValue({
      data: { access_token: 'a', refresh_token: 'r', must_change_password: true },
    } as never)
  })

  it('trimite telefonul ca telefon', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' })

    await userEvent.type(screen.getByLabelText('E-mail sau telefon'), '0744 555 666')
    await userEvent.type(screen.getByLabelText('Parolă'), 'Kmrt-4826')
    await userEvent.click(screen.getByRole('button', { name: 'Conectare' }))

    await waitFor(() =>
      expect(authApi.login).toHaveBeenCalledWith({ phone: '0744 555 666', password: 'Kmrt-4826' })
    )
  })

  it('trimite e-mailul ca e-mail și refuză un număr prea scurt', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' })
    const login = screen.getByLabelText('E-mail sau telefon')

    await userEvent.type(login, '0744')
    await userEvent.type(screen.getByLabelText('Parolă'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Conectare' }))
    expect(await screen.findByText('E-mail sau număr de telefon invalid')).toBeInTheDocument()
    expect(authApi.login).not.toHaveBeenCalled()

    await userEvent.clear(login)
    await userEvent.type(login, 'ion@ferma.ro')
    await userEvent.click(screen.getByRole('button', { name: 'Conectare' }))
    await waitFor(() =>
      expect(authApi.login).toHaveBeenCalledWith({ email: 'ion@ferma.ro', password: 'x' })
    )
  })

  it('operatorul de test fără e-mail intră cu telefonul', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' })

    await userEvent.click(screen.getByRole('button', { name: 'Operator telefon' }))
    await waitFor(() =>
      expect(authApi.login).toHaveBeenCalledWith({
        phone: '0700 000 014',
        password: 'AgriTest2026!',
      })
    )
  })
})
