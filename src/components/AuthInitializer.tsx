import { useEffect, useRef } from 'react'
import { useAuthStore } from '../store/auth.store'
import { refreshSession } from '../api/session'

/**
 * La montare, dacă există un refreshToken salvat, reîmprospătează sesiunea pentru a obține un
 * accessToken proaspăt. Folosește aceeași reîmprospătare ca cererile cu 401 (T94), ca să nu plece
 * două în paralel. Dacă serverul refuză sesiunea, utilizatorul e deconectat; fără semnal sau cu
 * serverul căzut, sesiunea salvată rămâne (T71) și se reîmprospătează la prima cerere cu 401.
 */
export default function AuthInitializer() {
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const setInitialized = useAuthStore((s) => s.setInitialized)
  const attempted = useRef(false)

  useEffect(() => {
    if (attempted.current) return
    attempted.current = true

    if (!refreshToken) {
      setInitialized()
      return
    }

    refreshSession()
      .catch(() => {
        // deconectarea sau banda „Fără conexiune” le tratează refreshSession
      })
      .finally(() => {
        setInitialized()
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
