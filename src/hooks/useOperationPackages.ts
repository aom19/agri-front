import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { operationPackageApi, type OperationPackagePayload } from '../api/operationPackage.api'
import { useAuthStore } from '../store/auth.store'

export const OPERATION_PACKAGES_KEY = ['operation-packages']

export function useOperationPackages(enabled = true) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: OPERATION_PACKAGES_KEY,
    queryFn: operationPackageApi.getAll,
    enabled: enabled && initialized && !!accessToken,
    staleTime: 5 * 60 * 1000,
  })
}

export function useSaveOperationPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | null; payload: OperationPackagePayload }) =>
      id == null ? operationPackageApi.create(payload) : operationPackageApi.update(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OPERATION_PACKAGES_KEY }),
  })
}

export function useDeleteOperationPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => operationPackageApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OPERATION_PACKAGES_KEY }),
  })
}
