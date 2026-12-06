import { useQuery } from '@tanstack/react-query'
import { salesApi } from '../api/sales.api'
import { useAuthStore } from '../store/auth.store'

export const SALES_KEY = ['sales']

/** Prețurile de vânzare pe luni: piața și ferma (T82). */
export function useSalePriceHistory() {
  const ready = useAuthStore((state) => state.initialized && !!state.accessToken)
  return useQuery({
    queryKey: [...SALES_KEY, 'price-history'],
    queryFn: salesApi.getPriceHistory,
    enabled: ready,
  })
}
