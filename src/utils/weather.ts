import dayjs from 'dayjs'
import 'dayjs/locale/ro'
import type { ForecastDay, WeatherIcon, WeatherLimits } from '../api/weather.api'

export const weatherIconSymbols: Record<WeatherIcon, string> = {
  sunny: '☀️',
  moon: '🌙',
  partly_cloudy: '🌤',
  cloudy: '☁️',
  rain: '🌧',
  snow: '❄️',
  showers: '🌦',
  storm: '⛈',
}

export const EMPTY_WEATHER_LIMITS: WeatherLimits = {
  max_precipitation_mm: null,
  max_wind_kmh: null,
  min_temperature_c: null,
  max_temperature_c: null,
}

/** 0,7 în loc de 0.7 */
export const decimal = (value: number) => String(value).replace('.', ',')
const number = decimal

/** Motivele pentru care ziua depășește pragurile template-ului (aceleași texte ca serverul, T80). */
export function limitReasons(limits: WeatherLimits | undefined, day: ForecastDay): string[] {
  if (!limits) return []
  const reasons: string[] = []
  const { max_precipitation_mm, max_wind_kmh, min_temperature_c, max_temperature_c } = limits
  if (max_precipitation_mm != null && day.precipitation_mm > max_precipitation_mm)
    reasons.push(
      `Ploaie ${number(day.precipitation_mm)} mm (prag ${number(max_precipitation_mm)} mm)`
    )
  if (max_wind_kmh != null && day.wind_max_kmh > max_wind_kmh)
    reasons.push(`Vânt ${number(day.wind_max_kmh)} km/h (prag ${number(max_wind_kmh)} km/h)`)
  if (min_temperature_c != null && day.temperature_max_c < min_temperature_c)
    reasons.push(
      `Prea rece: maxima ${number(day.temperature_max_c)} °C (minim ${number(min_temperature_c)} °C)`
    )
  if (max_temperature_c != null && day.temperature_max_c > max_temperature_c)
    reasons.push(
      `Prea cald: maxima ${number(day.temperature_max_c)} °C (prag ${number(max_temperature_c)} °C)`
    )
  return reasons
}

export function hasWeatherLimits(limits: WeatherLimits | undefined): boolean {
  return !!limits && Object.values(limits).some((value) => value != null)
}

/** Zilele (YYYY-MM-DD) dintre începutul și sfârșitul planificat, inclusiv; fără sfârșit, doar prima. */
export function plannedDates(start: string, end?: string | null): string[] {
  if (!start) return []
  const first = dayjs(start).startOf('day')
  const last = end && dayjs(end).isAfter(first) ? dayjs(end).startOf('day') : first
  const dates: string[] = []
  for (let day = first; !day.isAfter(last) && dates.length < 60; day = day.add(1, 'day')) {
    dates.push(day.format('YYYY-MM-DD'))
  }
  return dates
}

/** „lun. 7” pentru capul unei zile de prognoză. */
export function forecastDayLabel(date: string): string {
  return dayjs(date).locale('ro').format('ddd D')
}
