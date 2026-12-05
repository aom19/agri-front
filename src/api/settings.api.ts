import { api } from './axios'

/** De unde vine o locație: aleasă în setări, centrul terenurilor sau valoarea implicită din cod. */
export type LocationSource = 'settings' | 'fields' | 'default'

export type EffectiveLocation = {
  name: string
  latitude: number
  longitude: number
  zoom?: number
  source: LocationSource
}

export type FarmSettings = {
  farm_name: string
  weather_location_name: string | null
  weather_latitude: number | null
  weather_longitude: number | null
  map_center_latitude: number | null
  map_center_longitude: number | null
  map_zoom: number | null
  /** HH:MM */
  work_day_start: string
  work_hours_per_day: number
  updated_at: string
  updated_by_name?: string
  /** Locația folosită efectiv pentru vremea din antet. */
  weather: EffectiveLocation
  /** Centrul folosit efectiv de hărți când nu au terenuri de încadrat. */
  map_center: EffectiveLocation
}

export type FarmSettingsPayload = Pick<
  FarmSettings,
  | 'farm_name'
  | 'weather_location_name'
  | 'weather_latitude'
  | 'weather_longitude'
  | 'map_center_latitude'
  | 'map_center_longitude'
  | 'map_zoom'
  | 'work_day_start'
  | 'work_hours_per_day'
>

export type GeoPlace = {
  name: string
  region?: string
  country?: string
  latitude: number
  longitude: number
}

export const settingsApi = {
  get: () => api.get<FarmSettings>('/settings').then((r) => r.data),
  update: (payload: FarmSettingsPayload) =>
    api.put<FarmSettings>('/settings', payload).then((r) => r.data),
  searchPlaces: (q: string) =>
    api.get<GeoPlace[]>('/settings/places', { params: { q } }).then((r) => r.data),
}
