import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type AuthState = {
  accessToken: string | null
  refreshToken: string | null
  user: null | {
    id: number
    email: string
    role: string
  }
  initialized: boolean
  /** Parolă provizorie: aplicația redirecționează către schimbarea ei până când e schimbată. */
  mustChangePassword: boolean
  /** Deconectat pentru că i s-a dezactivat contul (T112): pagina de login spune motivul. */
  accountDisabled: boolean
  setTokens: (accessToken: string, refreshToken: string) => void
  setUser: (user: AuthState['user']) => void
  setMustChangePassword: (value: boolean) => void
  setInitialized: () => void
  logout: (reason?: { accountDisabled: boolean }) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      initialized: false,
      mustChangePassword: false,
      accountDisabled: false,
      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken, accountDisabled: false }),
      setUser: (user) => set({ user }),
      setMustChangePassword: (mustChangePassword) => set({ mustChangePassword }),
      setInitialized: () => set({ initialized: true }),
      logout: (reason) =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          mustChangePassword: false,
          accountDisabled: reason?.accountDisabled ?? false,
          initialized: true,
        }),
    }),
    {
      name: 'auth-storage',
      partialize: (s) => ({
        accessToken: s.accessToken,
        refreshToken: s.refreshToken,
        user: s.user,
        mustChangePassword: s.mustChangePassword,
      }),
    }
  )
)

// Mai multe file deschise (T94): sesiunea reîmprospătată într-o filă ajunge și în celelalte,
// altfel ele ar folosi un refresh token deja rotit și ar fi deconectate.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === 'auth-storage') void useAuthStore.persist.rehydrate()
  })
}
