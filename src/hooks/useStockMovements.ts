import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  stockMovementsApi,
  type StockBatchPayload,
  type StockMovementFilter,
  type StockMovementPayload,
} from '../api/stockMovement.api'
import { useAuthStore } from '../store/auth.store'

export const STOCK_MOVEMENTS_KEY = ['stock-movements']

export function useStockMovements(filter: StockMovementFilter, enabled = true) {
  const initialized = useAuthStore((state) => state.initialized)
  const accessToken = useAuthStore((state) => state.accessToken)

  return useQuery({
    queryKey: [...STOCK_MOVEMENTS_KEY, accessToken, filter],
    queryFn: () => stockMovementsApi.list(filter),
    enabled: enabled && initialized && !!accessToken,
    staleTime: 30 * 1000,
  })
}

function useAuthReady() {
  const initialized = useAuthStore((state) => state.initialized)
  const accessToken = useAuthStore((state) => state.accessToken)
  return initialized && !!accessToken
}

/** Totalurile mișcărilor care trec de filtre (aceleași filtre ca jurnalul). */
export function useStockMovementSummary(filter: StockMovementFilter, enabled = true) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...STOCK_MOVEMENTS_KEY, 'summary', filter],
    queryFn: () => stockMovementsApi.summary(filter),
    enabled: enabled && ready,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  })
}

/** Partenerii și autorii folosiți deja, pentru filtre (motive separate prin virgulă). */
export function useStockFilterOptions(reason?: string) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...STOCK_MOVEMENTS_KEY, 'filter-options', reason ?? ''],
    queryFn: () => stockMovementsApi.filterOptions(reason),
    enabled: ready,
    staleTime: 60 * 1000,
  })
}

/** Evoluția stocului și a prețului mediu al unei resurse, în perioadă. */
export function useResourceHistory(resourceId: number, from?: string, to?: string) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...STOCK_MOVEMENTS_KEY, 'history', resourceId, from ?? '', to ?? ''],
    queryFn: () => stockMovementsApi.history(resourceId, from, to),
    enabled: ready && resourceId > 0,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  })
}

function useInvalidateStock() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: STOCK_MOVEMENTS_KEY })
    queryClient.invalidateQueries({ queryKey: ['resources'] })
    queryClient.invalidateQueries({ queryKey: ['reports'] })
  }
}

export function useCreateStockMovement() {
  const invalidate = useInvalidateStock()

  return useMutation({
    mutationFn: (payload: StockMovementPayload) => stockMovementsApi.create(payload),
    onSuccess: invalidate,
  })
}

/** Un document cu mai multe produse, într-o singură tranzacție. */
export function useCreateStockBatch() {
  const invalidate = useInvalidateStock()

  return useMutation({
    mutationFn: (payload: StockBatchPayload) => stockMovementsApi.createBatch(payload),
    onSuccess: invalidate,
  })
}

/** Anulează o achiziție sau o vânzare (mișcare inversă). */
export function useReverseStockMovement() {
  const invalidate = useInvalidateStock()

  return useMutation({
    mutationFn: ({ id, notes }: { id: number; notes?: string }) =>
      stockMovementsApi.reverse(id, notes),
    onSuccess: invalidate,
  })
}
