import { describe, expect, it } from 'vitest'
import type { Season } from '../../api/crops.api'
import { currentSeason, isoDay, presetPeriod } from '../periods'

const season = (patch: Partial<Season>) =>
  ({
    id: 1,
    name: '2026',
    start_date: '2025-09-01',
    end_date: null,
    is_active: false,
    ...patch,
  }) as Season

// T51–T53: scurtăturile de perioadă din filtre
describe('periods', () => {
  // joi, 5 noiembrie 2026
  const now = new Date(2026, 10, 5, 15, 30)

  it('azi, săptămâna (de luni), luna curentă și luna trecută', () => {
    expect(isoDay(now)).toBe('2026-11-05')
    expect(presetPeriod('all', now)).toEqual({ from: '', to: '' })
    expect(presetPeriod('today', now)).toEqual({ from: '2026-11-05', to: '2026-11-05' })
    expect(presetPeriod('week', now)).toEqual({ from: '2026-11-02', to: '2026-11-05' })
    expect(presetPeriod('month', now)).toEqual({ from: '2026-11-01', to: '2026-11-05' })
    expect(presetPeriod('last_month', now)).toEqual({ from: '2026-10-01', to: '2026-10-31' })
    // duminica aparține săptămânii începute luni
    expect(presetPeriod('week', new Date(2026, 10, 8))).toEqual({
      from: '2026-11-02',
      to: '2026-11-08',
    })
    // ianuarie: luna trecută e decembrie anul trecut
    expect(presetPeriod('last_month', new Date(2026, 0, 15))).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    })
  })

  it('sezonul curent: cel activ sau cel care cuprinde ziua de azi', () => {
    const old = season({ id: 1, start_date: '2024-09-01', end_date: '2025-08-31' })
    const running = season({ id: 2, start_date: '2025-09-01' })
    expect(currentSeason([old, running], now)?.id).toBe(2)
    expect(
      currentSeason(
        [old, { ...running, is_active: false }, { ...old, id: 3, is_active: true }],
        now
      )?.id
    ).toBe(3)
    expect(currentSeason([old], now)).toBeNull()
    expect(currentSeason(undefined, now)).toBeNull()

    expect(presetPeriod('season', now, running)).toEqual({ from: '2025-09-01', to: '2026-11-05' })
    // un sezon încheiat se oprește la data lui de sfârșit
    expect(presetPeriod('season', now, old)).toEqual({ from: '2024-09-01', to: '2025-08-31' })
    expect(presetPeriod('season', now, null)).toBeNull()
  })
})
