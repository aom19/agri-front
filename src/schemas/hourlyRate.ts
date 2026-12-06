import { z } from 'zod'

/** Tariful pe oră din formular (T77): gol sau un număr între 0 și 10.000 lei. */
export const hourlyRateSchema = z
  .string()
  .trim()
  .refine(
    (v) => {
      if (v === '') return true
      const rate = Number(v.replace(',', '.'))
      return Number.isFinite(rate) && rate >= 0 && rate <= 10000
    },
    { message: 'Tariful trebuie să fie între 0 și 10.000 lei pe oră.' }
  )

/** Tariful din formular: număr, sau null când lipsește. */
export function hourlyRateFromForm(value: string): number | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : Number(trimmed.replace(',', '.'))
}
