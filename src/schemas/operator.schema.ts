import { z } from 'zod'
import { hourlyRateSchema } from './hourlyRate'

export const operatorStatusValues = ['active', 'inactive'] as const

export type OperatorStatusValue = (typeof operatorStatusValues)[number]

export const operatorStatusOptions: ReadonlyArray<{ label: string; value: OperatorStatusValue }> = [
  { label: 'Activ', value: 'active' },
  { label: 'Inactiv', value: 'inactive' },
]

export const operatorFormSchema = z.object({
  first_name: z.string().trim().min(1, 'Prenumele operatorului este obligatoriu.'),
  last_name: z.string().trim(),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\+?[0-9\s\-().]{7,20}$/.test(v), {
      message: 'Numărul de telefon este invalid.',
    }),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || z.string().email().safeParse(v).success, {
      message: 'Adresa de email este invalidă.',
    }),
  notes: z.string().trim(),
  /** Programul în ore pe zi (T60); gol = programul fermei. */
  work_hours_per_day: z
    .string()
    .trim()
    .refine(
      (v) => {
        if (v === '') return true
        const hours = Number(v.replace(',', '.'))
        return Number.isFinite(hours) && hours >= 0.5 && hours <= 16
      },
      { message: 'Programul trebuie să fie între 0,5 și 16 ore pe zi.' }
    ),
  /** Tariful pe oră pentru manoperă (T77); gol = fără manoperă în cost. */
  hourly_rate: hourlyRateSchema,
})

/** Orele pe zi din formular: număr, sau null pentru programul fermei. */
export function workHoursFromForm(value: string): number | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : Number(trimmed.replace(',', '.'))
}

export type OperatorFormValues = z.infer<typeof operatorFormSchema>
export type OperatorFormErrors = Partial<Record<keyof OperatorFormValues, string>>
