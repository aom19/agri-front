import type { WeatherLimits } from '../../api/weather.api'

export type WeatherLimitsForm = Record<keyof WeatherLimits, string>

export const EMPTY_WEATHER_LIMITS_FORM: WeatherLimitsForm = {
  max_precipitation_mm: '',
  max_wind_kmh: '',
  min_temperature_c: '',
  max_temperature_c: '',
}

export function weatherLimitsToForm(limits?: WeatherLimits): WeatherLimitsForm {
  const text = (value: number | null | undefined) => (value == null ? '' : String(value))
  return {
    max_precipitation_mm: text(limits?.max_precipitation_mm),
    max_wind_kmh: text(limits?.max_wind_kmh),
    min_temperature_c: text(limits?.min_temperature_c),
    max_temperature_c: text(limits?.max_temperature_c),
  }
}

/** Pragurile din formular; câmp gol = fără prag. Întoarce eroarea pentru valori fără sens. */
export function weatherLimitsFromForm(form: WeatherLimitsForm): {
  limits: WeatherLimits
  error?: string
} {
  const parse = (value: string) => {
    const trimmed = value.trim().replace(',', '.')
    return trimmed === '' ? null : Number(trimmed)
  }
  const limits: WeatherLimits = {
    max_precipitation_mm: parse(form.max_precipitation_mm),
    max_wind_kmh: parse(form.max_wind_kmh),
    min_temperature_c: parse(form.min_temperature_c),
    max_temperature_c: parse(form.max_temperature_c),
  }
  if (Object.values(limits).some((value) => value != null && !Number.isFinite(value))) {
    return { limits, error: 'Pragurile de vreme trebuie să fie numere.' }
  }
  if ((limits.max_precipitation_mm ?? 0) < 0 || (limits.max_wind_kmh ?? 0) < 0) {
    return { limits, error: 'Ploaia și vântul nu pot fi negative.' }
  }
  if (
    limits.min_temperature_c != null &&
    limits.max_temperature_c != null &&
    limits.min_temperature_c > limits.max_temperature_c
  ) {
    return { limits, error: 'Temperatura minimă de lucru nu poate trece de cea maximă.' }
  }
  return { limits }
}
