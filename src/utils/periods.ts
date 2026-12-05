import type { Season } from '../api/crops.api'

/** O perioadă de filtrare, cu zilele YYYY-MM-DD incluse; '' = fără limită. */
export type Period = { from: string; to: string }

export type PeriodPresetKey = 'all' | 'today' | 'week' | 'month' | 'last_month' | 'season'

export const PERIOD_PRESET_LABELS: Record<PeriodPresetKey, string> = {
  all: 'Toată perioada',
  today: 'Azi',
  week: 'Săptămâna aceasta',
  month: 'Luna aceasta',
  last_month: 'Luna trecută',
  season: 'Sezonul curent',
}

/** Ziua locală, YYYY-MM-DD. */
export function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Sezonul curent: cel marcat activ sau, fără el, cel care cuprinde ziua de azi. Un sezon fără
 * dată de sfârșit e în curs.
 */
export function currentSeason(seasons: Season[] | undefined, now = new Date()): Season | null {
  if (!seasons?.length) return null
  const today = isoDay(now)
  return (
    seasons.find((season) => season.is_active) ??
    seasons.find(
      (season) => season.start_date <= today && (!season.end_date || season.end_date >= today)
    ) ??
    null
  )
}

/**
 * Intervalul unei scurtături. Săptămâna începe luni; perioadele în curs se termină azi (o mișcare
 * nu poate fi în viitor). Sezonul curent lipsește (null) când nu există un sezon.
 */
export function presetPeriod(
  key: PeriodPresetKey,
  now = new Date(),
  season: Season | null = null
): Period | null {
  const today = isoDay(now)
  switch (key) {
    case 'all':
      return { from: '', to: '' }
    case 'today':
      return { from: today, to: today }
    case 'week': {
      const monday = new Date(now)
      monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
      return { from: isoDay(monday), to: today }
    }
    case 'month':
      return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: today }
    case 'last_month':
      return {
        from: isoDay(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: isoDay(new Date(now.getFullYear(), now.getMonth(), 0)),
      }
    case 'season': {
      if (!season) return null
      const end = season.end_date?.slice(0, 10)
      return { from: season.start_date.slice(0, 10), to: end && end < today ? end : today }
    }
  }
}
