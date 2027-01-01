import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rolesApi, type RolePayload } from '../api/roles.api'
import { useAuthStore } from '../store/auth.store'

export const ROLES_KEY = ['roles']

export function useRoles(enabled = true) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: rolesApi.getAll,
    enabled: enabled && initialized && !!accessToken,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  })
}

export function useRolePermissions(id: string, enabled: boolean = true) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: ['role-permissions', id],
    queryFn: () => rolesApi.getRolePermissions(id),
    enabled: enabled && initialized && !!accessToken,
    staleTime: 60 * 1000,
  })
}

/** După o schimbare de rol: lista, permisiunile rolului și, dacă e rolul propriu, meniul. */
function useInvalidateRoles() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: ROLES_KEY })
    queryClient.invalidateQueries({ queryKey: ['role-permissions'] })
    // numele rolului apare și în lista de conturi, iar conturile lui pot apărea la Operatori
    queryClient.invalidateQueries({ queryKey: ['users'] })
    queryClient.invalidateQueries({ queryKey: ['operators'] })
  }
}

export function useSaveRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: RolePayload }) =>
      id ? rolesApi.update(id, payload) : rolesApi.create(payload),
    onSuccess: invalidate,
  })
}

export function useDeleteRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({ mutationFn: (id: number) => rolesApi.remove(id), onSuccess: invalidate })
}
