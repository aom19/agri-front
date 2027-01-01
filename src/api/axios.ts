import axios, { type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../store/auth.store'
import { useConnectionStore } from '../store/connection.store'
import { isNetworkError } from './network'
import { refreshSession } from './session'

if (!import.meta.env.VITE_API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL nu este definit. Verifică fișierul .env')
}

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => {
    useConnectionStore.getState().setOnline(true)
    return response
  },
  async (error) => {
    const originalRequest: InternalAxiosRequestConfig = error.config
    // banda „Fără conexiune” (T71): orice cerere fără răspuns înseamnă că nu e semnal
    useConnectionStore.getState().setOnline(!isNetworkError(error))

    // Parolă provizorie: serverul refuză orice altceva cu 403 + cod; interfața redirecționează
    if (
      error.response?.status === 403 &&
      error.response?.data?.code === 'password_change_required'
    ) {
      useAuthStore.getState().setMustChangePassword(true)
      return Promise.reject(error)
    }

    // Nu face refresh pentru rutele de auth fără token (login, register, refresh)
    const noTokenRoutes = [
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/confirm-email',
      '/auth/forgot-password',
      '/auth/reset-password',
    ]
    const isAuthRoute = noTokenRoutes.some((r) => originalRequest.url?.startsWith(r))
    if (error.response?.status !== 401 || originalRequest._retry || isAuthRoute) {
      return Promise.reject(error)
    }

    originalRequest._retry = true

    // Cererea a plecat cu un token înlocuit între timp (altă cerere sau pornirea aplicației a
    // reîmprospătat deja sesiunea): se reia cu cel nou, fără încă o reîmprospătare (T94).
    const current = useAuthStore.getState().accessToken
    const sent = String(originalRequest.headers.Authorization ?? '')
    if (current && sent !== `Bearer ${current}`) {
      originalRequest.headers.Authorization = `Bearer ${current}`
      return api(originalRequest)
    }

    if (!useAuthStore.getState().refreshToken) {
      useAuthStore.getState().logout()
      return Promise.reject(error)
    }

    const token = await refreshSession()
    originalRequest.headers.Authorization = `Bearer ${token}`
    return api(originalRequest)
  }
)
