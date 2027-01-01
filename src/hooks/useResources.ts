import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { resourceApi, type ResourceListFilter, type ResourcePayload } from '../api/resource.api'
import { useAuthStore } from '../store/auth.store'

export const RESOURCES_KEY = ['resources']

/** Lista de resurse; cu filtru, filtrarea se face în API (categorie, text). */
export function useResources(filter: ResourceListFilter = {}, enabled = true) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...RESOURCES_KEY, filter],
    queryFn: () => resourceApi.getAllResources(filter),
    enabled: enabled && initialized && !!accessToken,
    // la schimbarea filtrului rămâne lista veche pe ecran până vine cea nouă
    placeholderData: keepPreviousData,
    // include stocul, care se schimbă la fiecare mișcare
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
  })
}

/** O resursă după id (ex. una nou creată, care nu e pe pagina curentă). */
export function useResource(id: number | null, enabled = true) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...RESOURCES_KEY, 'detail', id],
    queryFn: () => resourceApi.getResourceById(String(id)),
    enabled: enabled && id != null && initialized && !!accessToken,
    staleTime: 30 * 1000,
  })
}

/** Cifrele de sus ale paginii Stocuri: valoare, sub minim, la lucrări în curs, achizițiile lunii. */
export function useStockSummary() {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...RESOURCES_KEY, 'summary'],
    queryFn: resourceApi.getStockSummary,
    enabled: initialized && !!accessToken,
    staleTime: 30 * 1000,
  })
}

/** Necesarul lucrărilor nefinalizate; se recitește la fiecare deschidere, pentru că îl schimbă și planificarea. */
export function usePlannedNeeds(excludeOperationId?: number | null, enabled = true) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...RESOURCES_KEY, 'planned-needs', excludeOperationId ?? null],
    queryFn: () => resourceApi.getPlannedNeeds(excludeOperationId),
    enabled: enabled && initialized && !!accessToken,
    staleTime: 0,
  })
}

export function usePlannedNeedWorks(resourceId: number) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...RESOURCES_KEY, 'planned-works', resourceId],
    queryFn: () => resourceApi.getPlannedNeedWorks(resourceId),
    enabled: initialized && !!accessToken,
    staleTime: 0,
  })
}

/** Numărul de resurse pe categorie, pentru butoanele de filtrare. */
export function useResourceCategoryCounts() {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...RESOURCES_KEY, 'category-counts'],
    queryFn: resourceApi.getResourceCategoryCounts,
    enabled: initialized && !!accessToken,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateResource() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: ResourcePayload) => resourceApi.createResource(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RESOURCES_KEY }),
  })
}

export function useUpdateResource() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ResourcePayload }) =>
      resourceApi.updateResource(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RESOURCES_KEY }),
  })
}

export function useDeleteResource() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => resourceApi.deleteResource(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RESOURCES_KEY }),
  })
}
