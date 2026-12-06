import { z } from 'zod'
import { hourlyRateSchema } from './hourlyRate'

export const operatorStatusValues = ['active', 'inactive'] as const

export type OperatorStatusValue = (typeof operatorStatusValues)[number]

export const operatorStatusOptions: ReadonlyArray<{ label: string; value: OperatorStatusValue }> = [
  { label: 'Activ', value: 'active' },
  { label: 'Inactiv', value: 'inactive' },
]

/** Lungimea minimă a parolei provizorii (T68), ca în API. */
export const MIN_TEMPORARY_PASSWORD = 8

export const temporaryPasswordSchema = z
  .string()
  .min(
    MIN_TEMPORARY_PASSWORD,
    `Parola provizorie are cel puțin ${MIN_TEMPORARY_PASSWORD} caractere.`
  )

export const operatorFormSchema = z
  .object({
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
    /** Parola provizorie la creare (T68); gol = fără acces încă. */
    password: z.string().refine((v) => v === '' || v.length >= MIN_TEMPORARY_PASSWORD, {
      message: `Parola provizorie are cel puțin ${MIN_TEMPORARY_PASSWORD} caractere.`,
    }),
  })
  .refine((v) => v.password === '' || v.phone !== '' || v.email !== '', {
    message: 'Operatorul intră cu telefonul: completează întâi telefonul.',
    path: ['password'],
  })

/** Orele pe zi din formular: număr, sau null pentru programul fermei. */
export function workHoursFromForm(value: string): number | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : Number(trimmed.replace(',', '.'))
}

export type OperatorFormValues = z.infer<typeof operatorFormSchema>
export type OperatorFormErrors = Partial<Record<keyof OperatorFormValues, string>>
