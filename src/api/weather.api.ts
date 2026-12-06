import { api } from './axios'

export type CurrentWeather = {
  location: string
  temperature_c: number
  condition: string
  icon: WeatherIcon
  weather_code: number
  observed_at: string
  source: string
  humidity_percent?: number
  wind_speed_kmh?: number
  wind_direction_deg?: number
  precipitation_mm?: number
  cloud_cover_percent?: number
}

export type WeatherIcon =
  | 'sunny'
  | 'moon'
  | 'partly_cloudy'
  | 'cloudy'
  | 'rain'
  | 'snow'
  | 'showers'
  | 'storm'

export type CurrentWeatherParams = {
  lat: number
  lng: number
  location?: string
}

/** Prognoza unei zile (Open-Meteo), în ora fermei (T80). */
export type ForecastDay = {
  date: string // YYYY-MM-DD
  weather_code: number
  condition: string
  icon: WeatherIcon
  temperature_min_c: number
  temperature_max_c: number
  precipitation_mm: number
  precipitation_probability?: number
  wind_max_kmh: number
}

export type WeatherForecast = {
  location: string
  source: string
  fetched_at: string
  days: ForecastDay[]
}

/** Pragurile de vreme ale unui template; null = fără prag (T80). */
export type WeatherLimits = {
  max_precipitation_mm: number | null
  max_wind_kmh: number | null
  /** Temperatura minimă de lucru: ziua e prea rece dacă nici maxima ei nu ajunge la prag. */
  min_temperature_c: number | null
  max_temperature_c: number | null
}

export type WeatherWarningDay = {
  date: string
  condition: string
  icon: WeatherIcon
  reasons: string[]
}

/** Lucrarea are zile planificate în care prognoza depășește pragurile template-ului. */
export type FieldOperationWeatherWarning = {
  field_operation_id: number
  days: WeatherWarningDay[]
}

export const weatherApi = {
  getCurrent: (params?: CurrentWeatherParams) =>
    api.get<CurrentWeather>('/weather/current', { params }).then((r) => r.data),
  getForecast: () => api.get<WeatherForecast>('/weather/forecast').then((r) => r.data),
  getWarnings: () =>
    api.get<FieldOperationWeatherWarning[]>('/weather/warnings').then((r) => r.data),
}
