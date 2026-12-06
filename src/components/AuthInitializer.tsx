import { useEffect, useRef } from 'react'
import axios from 'axios'
import { useAuthStore } from '../store/auth.store'
import { useNotificationStore } from '../store/notification.store'
import { isSessionRejected } from '../api/network'

/**
 * La montare, dacă există un refreshToken salvat, apelează /auth/refresh
 * pentru a valida sesiunea și a obține un accessToken proaspăt.
 * Dacă serverul refuză sesiunea (token expirat/invalid), face logout automat; fără semnal sau cu
 * serverul căzut, sesiunea salvată rămâne (T71) și se reîmprospătează la prima cerere cu 401.
 */
export default function AuthInitializer() {
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const setTokens = useAuthStore((s) => s.setTokens)
  const logout = useAuthStore((s) => s.logout)
  const setInitialized = useAuthStore((s) => s.setInitialized)
  const show = useNotificationStore((s) => s.show)
  const attempted = useRef(false)

  useEffect(() => {
    if (attempted.current) return
    attempted.current = true

    if (!refreshToken) {
      setInitialized()
      return
    }

    axios
      .post(`${import.meta.env.VITE_API_BASE_URL}/auth/refresh`, {
        refresh_token: refreshToken,
      })
      .then((res) => {
        setTokens(res.data.access_token, res.data.refresh_token)
      })
      .catch((error) => {
        if (!isSessionRejected(error)) return
        logout()
        show('Sesiunea a expirat. Te-ai deconectat automat.', 'warning')
      })
      .finally(() => {
        setInitialized()
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
