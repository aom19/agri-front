import { z } from 'zod'

export const implementTypeValues = [
  'plow',
  'disc_harrow',
  'cultivator',
  'seeder',
  'fertilizer_spreader',
  'sprayer',
  'trailer',
  'header',
  'other',
] as const

export const implementStatusValues = ['active', 'maintenance', 'inactive'] as const

export type ImplementTypeValue = (typeof implementTypeValues)[number]
export type ImplementStatusValue = (typeof implementStatusValues)[number]

export const implementTypeOptions: ReadonlyArray<{ label: string; value: ImplementTypeValue }> = [
  { label: 'Plug', value: 'plow' },
  { label: 'Grapă cu discuri', value: 'disc_harrow' },
  { label: 'Cultivator', value: 'cultivator' },
  { label: 'Semănătoare', value: 'seeder' },
  { label: 'Distribuitor îngrășăminte', value: 'fertilizer_spreader' },
  { label: 'Pulverizator', value: 'sprayer' },
  { label: 'Remorcă', value: 'trailer' },
  { label: 'Header', value: 'header' },
  { label: 'Altele', value: 'other' },
]

export const implementStatusOptions: ReadonlyArray<{
  label: string
  value: ImplementStatusValue
}> = [
  { label: 'Activ', value: 'active' },
  { label: 'In mentenanta', value: 'maintenance' },
  { label: 'Inactiv', value: 'inactive' },
]

export const implementFormSchema = z.object({
  name: z.string().trim().min(1, 'Numele echipamentului este obligatoriu.'),
  code: z.string().trim().min(1, 'Codul echipamentului este obligatoriu.'),
  type: z.enum(implementTypeValues, { message: 'Tipul echipamentului nu este valid.' }),
  brand: z.string().trim(),
  model: z.string().trim(),
  year: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d+$/.test(value), {
      message: 'Anul trebuie să fie un număr întreg.',
    })
    .refine(
      (value) =>
        value === '' || (Number(value) >= 1900 && Number(value) <= new Date().getFullYear()),
      {
        message: `Anul trebuie să fie între 1900 și ${new Date().getFullYear()}.`,
      }
    ),
  workingWidth: z
    .string()
    .trim()
    .refine((value) => value === '' || !Number.isNaN(Number(value)), {
      message: 'Lățimea de lucru trebuie să fie un număr.',
    })
    .refine((value) => value === '' || Number(value) > 0, {
      message: 'Lățimea de lucru trebuie să fie mai mare decât 0.',
    }),
  capacity: z
    .string()
    .trim()
    .refine((value) => value === '' || !Number.isNaN(Number(value)), {
      message: 'Capacitatea trebuie să fie un număr.',
    })
    .refine((value) => value === '' || Number(value) > 0, {
      message: 'Capacitatea trebuie să fie mai mare decât 0.',
    }),
  status: z.enum(implementStatusValues, { message: 'Starea echipamentului nu este validă.' }),
  notes: z.string().trim(),
})

export type ImplementFormValues = z.infer<typeof implementFormSchema>
export type ImplementFormErrors = Partial<Record<keyof ImplementFormValues, string>>
