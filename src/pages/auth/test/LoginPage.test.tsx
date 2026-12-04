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

    for (const name of ['Admin', 'Manager', 'Operator 1', 'Operator 2', 'Operator 3', 'Viewer']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })
})
