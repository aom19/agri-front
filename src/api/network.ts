import axios from 'axios'

/** Cererea n-a primit niciun răspuns: fără semnal, server oprit, timeout (nu și o anulare). */
export function isNetworkError(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response && error.code !== 'ERR_CANCELED'
}

/**
 * Serverul a refuzat sesiunea (T71): doar atunci deconectăm. O eroare de rețea sau a serverului
 * (5xx) la reîmprospătarea sesiunii o lasă neatinsă, iar cererea se poate relua mai târziu.
 */
export function isSessionRejected(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false
  const status = error.response?.status
  return status === 401 || status === 400
}

/** Serverul a refuzat sesiunea pentru că administratorul a dezactivat contul (T112). */
export function isAccountDisabled(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.data?.code === 'account_disabled'
}
