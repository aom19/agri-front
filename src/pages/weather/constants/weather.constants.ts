import type { LatLngTuple } from 'leaflet'
import type { WeatherIcon } from '../../../api/weather.api'
import type { WeatherLayer } from '../types/weather.types'

export const DEFAULT_CENTER: LatLngTuple = [46.27749, 28.20052]
export const FIELD_POLYGON_COLOR = '#10b981'
export const FIELD_POLYGON_FILL = 'rgba(16, 185, 129, 0.22)'
export const RADAR_ZOOM = 7

export const WEATHER_ICON_SYMBOLS: Record<WeatherIcon, string> = {
  sunny: '☀️',
  moon: '🌙',
  partly_cloudy: '🌤',
  cloudy: '☁️',
  rain: '🌧',
  snow: '❄️',
  showers: '🌦',
  storm: '⛈',
}

export const weatherLayerLabels: Record<WeatherLayer, string> = {
  none: 'Terenuri',
  temperature: 'Temperatură',
  humidity: 'Umiditate',
  wind: 'Vânt',
  precipitation: 'Precipitații',
}

/** Intervalele din legendă; culorile sunt cele întoarse de `getLayerColor` pentru fiecare interval. */
export const LAYER_LEGEND: Partial<Record<WeatherLayer, Array<{ color: string; label: string }>>> =
  {
    temperature: [
      { color: '#38bdf8', label: '< 8°C' },
      { color: '#22c55e', label: '8-17°C' },
      { color: '#f59e0b', label: '18-27°C' },
      { color: '#ef4444', label: '28°C+' },
    ],
    humidity: [
      { color: '#f59e0b', label: '< 35%' },
      { color: '#22c55e', label: '35-69%' },
      { color: '#2563eb', label: '70%+' },
    ],
    precipitation: [
      { color: '#a7f3d0', label: '0 mm' },
      { color: '#38bdf8', label: '< 1 mm' },
      { color: '#2563eb', label: '1-3.9 mm' },
      { color: '#7c3aed', label: '4 mm+' },
    ],
    wind: [{ color: '#0d1f17', label: 'săgeata arată direcția vântului' }],
  }
