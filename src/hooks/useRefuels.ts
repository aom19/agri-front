import { useMutation, useQueryClient } from '@tanstack/react-query'
import { refuelsApi, type CreateRefuelPayload, type RefuelFilter } from '../api/refuels.api'
import type { PageParams } from '../api/pagination'
import { usePagedQuery } from './usePagedQuery'
import { RESOURCES_KEY } from './useResources'
import { STOCK_MOVEMENTS_KEY } from './useStockMovements'
import { FIELD_OPERATIONS_KEY } from './useFieldOperations'
import { MACHINE_KEY } from './useMachines'

export const REFUELS_KEY = ['refuels']

export function useRefuelsPage(params: RefuelFilter & PageParams) {
  return usePagedQuery(REFUELS_KEY, refuelsApi.list, params)
}

/** O alimentare schimbă stocul și orele mașinii, deci se reîncarcă și listele lor. */
function useInvalidateAfterRefuel() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: REFUELS_KEY })
    queryClient.invalidateQueries({ queryKey: RESOURCES_KEY })
    queryClient.invalidateQueries({ queryKey: STOCK_MOVEMENTS_KEY })
    queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY })
    queryClient.invalidateQueries({ queryKey: MACHINE_KEY })
  }
}

export function useCreateRefuel() {
  const invalidate = useInvalidateAfterRefuel()
  return useMutation({
    mutationFn: (payload: CreateRefuelPayload) => refuelsApi.create(payload),
    onSuccess: invalidate,
  })
}

export function useCorrectRefuel() {
  const invalidate = useInvalidateAfterRefuel()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number
      payload: { refueled_at: string; hour_meter: number | null }
    }) => refuelsApi.correct(id, payload),
    onSuccess: invalidate,
  })
}

export function useCancelRefuel() {
  const invalidate = useInvalidateAfterRefuel()
  return useMutation({
    mutationFn: (id: number) => refuelsApi.cancel(id),
    onSuccess: invalidate,
  })
}
