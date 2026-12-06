import { useQuery } from '@tanstack/react-query'
import { weatherApi, type CurrentWeatherParams } from '../api/weather.api'

// fără coordonate, serverul întoarce vremea pentru locația din setările fermei (T74)
export const CURRENT_WEATHER_KEY = ['current-weather', 'farm']

export function useCurrentWeather(params?: CurrentWeatherParams) {
  return useQuery({
    queryKey: params
      ? [
          'current-weather',
          params.lat.toFixed(4),
          params.lng.toFixed(4),
          params.location ?? 'teren',
        ]
      : CURRENT_WEATHER_KEY,
    queryFn: () => weatherApi.getCurrent(params),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 1,
  })
}

export const WEATHER_FORECAST_KEY = ['weather-forecast']
// sub cheia lucrărilor: orice schimbare a unei lucrări reîncarcă și avertismentele
export const WEATHER_WARNINGS_KEY = ['field-operations', 'weather-warnings']

/** Prognoza pe 16 zile pentru locația fermei (T80); serverul o ține o oră în cache. */
export function useWeatherForecast(enabled = true) {
  return useQuery({
    queryKey: WEATHER_FORECAST_KEY,
    queryFn: weatherApi.getForecast,
    enabled,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })
}

/** Lucrările planificate în zile nepotrivite; doar pentru cine planifică (field_operations:write). */
export function useWeatherWarnings(enabled = true) {
  return useQuery({
    queryKey: WEATHER_WARNINGS_KEY,
    queryFn: weatherApi.getWarnings,
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })
}
