import { describe, expect, it } from 'vitest'
import { toIsoDate } from '../dateFormat'

// T142: la puțin după miezul nopții, ziua e cea locală, nu cea UTC.
describe('toIsoDate', () => {
  it.each([
    [new Date(2026, 11, 13, 0, 30), '2026-12-13'],
    [new Date(2026, 6, 1, 0, 30), '2026-07-01'],
    [new Date(2026, 0, 1, 23, 59), '2026-01-01'],
  ])('%s', (date, day) => expect(toIsoDate(date)).toBe(day))
})
