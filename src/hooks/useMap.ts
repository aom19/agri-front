import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { mapApi } from '../api/map.api'
import { useAuthStore } from '../store/auth.store'

// Toate cererile hărții stau sub aceeași cheie: o actualizare (de exemplu o notificare pe
// WebSocket despre o lucrare) le poate reîncărca cu invalidateQueries({ queryKey: MAP_KEY }).
export const MAP_KEY = ['map']

function useAuthReady() {
  const initialized = useAuthStore((state) => state.initialized)
  const accessToken = useAuthStore((state) => state.accessToken)
  return initialized && !!accessToken
}

export function useMapCrops(seasonId: number | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...MAP_KEY, 'crops', seasonId ?? 0],
    queryFn: () => mapApi.getCrops(seasonId),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  })
}

export function useMapWorks() {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...MAP_KEY, 'works'],
    queryFn: mapApi.getWorks,
    enabled: ready,
    staleTime: 60 * 1000,
  })
}

export function useMapFieldWorks(fieldId: string | null) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...MAP_KEY, 'field-works', fieldId],
    queryFn: () => mapApi.getFieldWorks(fieldId as string),
    enabled: ready && !!fieldId,
    staleTime: 60 * 1000,
  })
}
