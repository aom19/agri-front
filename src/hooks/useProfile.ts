import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { profileApi, type UpdateProfileRequest } from '../api/profile.api'
import type { DataScope } from '../api/roles.api'
import { useAuthStore } from '../store/auth.store'

export const PROFILE_KEY = ['profile']

export function useProfile() {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)
  return useQuery({
    queryKey: [...PROFILE_KEY, accessToken],
    queryFn: () => profileApi.get().then((r) => r.data),
    enabled: initialized && !!accessToken,
  })
}

/** Codul rolului utilizatorului (admin, manager, operator…), ca în meniul aplicației. */
export function useRoleCode(): string | undefined {
  const { data: profile } = useProfile()
  const user = useAuthStore((s) => s.user)
  return (profile?.role_code ?? profile?.role ?? user?.role)?.toLowerCase()
}

/** Ce date vede contul (T148): doar lucrările lui sau toată ferma; undefined până vine profilul. */
export function useDataScope(): DataScope | undefined {
  const { data: profile } = useProfile()
  return profile?.data_scope
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdateProfileRequest) => profileApi.update(data).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROFILE_KEY }),
  })
}

export function useUploadPhoto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => profileApi.uploadPhoto(file).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROFILE_KEY }),
  })
}
