import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LatLngTuple } from 'leaflet'
import { settingsApi, type FarmSettingsPayload } from '../api/settings.api'
import { useAuthStore } from '../store/auth.store'

export const FARM_SETTINGS_KEY = ['farm-settings']

/** Centrul folosit până se încarcă setările (Cantemir, ca înainte de T74). */
export const FALLBACK_MAP_CENTER: LatLngTuple = [46.27749, 28.20052]
export const FALLBACK_MAP_ZOOM = 13

export function useFarmSettings() {
  const ready = useAuthStore((state) => state.initialized && !!state.accessToken)
  return useQuery({
    queryKey: FARM_SETTINGS_KEY,
    queryFn: settingsApi.get,
    enabled: ready,
    staleTime: 10 * 60 * 1000,
  })
}

/** Centrul și zoomul implicite ale hărților: din setări, altfel centrul terenurilor. */
export function useMapDefaults(): { center: LatLngTuple; zoom: number } {
  const { data } = useFarmSettings()
  if (!data) return { center: FALLBACK_MAP_CENTER, zoom: FALLBACK_MAP_ZOOM }
  return {
    center: [data.map_center.latitude, data.map_center.longitude],
    zoom: data.map_center.zoom ?? FALLBACK_MAP_ZOOM,
  }
}

export function useUpdateFarmSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: FarmSettingsPayload) => settingsApi.update(payload),
    onSuccess: (settings) => {
      queryClient.setQueryData(FARM_SETTINGS_KEY, settings)
      // vremea din antet se cere pentru locația fermei, care tocmai s-a putut schimba
      queryClient.invalidateQueries({ queryKey: ['current-weather'] })
    },
  })
}

export function usePlaceSearch(query: string) {
  const trimmed = query.trim()
  return useQuery({
    queryKey: ['place-search', trimmed.toLowerCase()],
    queryFn: () => settingsApi.searchPlaces(trimmed),
    enabled: trimmed.length >= 2,
    staleTime: 60 * 60 * 1000,
    retry: false,
  })
}
