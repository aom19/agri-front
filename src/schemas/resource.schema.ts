import { z } from 'zod'

/** Categoriile resurselor (T49): o listă fixă, în aceeași ordine ca în API. */
export const resourceCategoryValues = [
  'fuel',
  'fertilizer',
  'pesticide',
  'seed',
  'water',
  'harvest',
  'other',
] as const

export type ResourceCategoryValue = (typeof resourceCategoryValues)[number]

export const resourceCategoryOptions: ReadonlyArray<{
  label: string
  value: ResourceCategoryValue
}> = [
  { label: 'Combustibil', value: 'fuel' },
  { label: 'Fertilizant', value: 'fertilizer' },
  { label: 'Pesticid', value: 'pesticide' },
  { label: 'Semințe', value: 'seed' },
  { label: 'Apă', value: 'water' },
  { label: 'Recoltă', value: 'harvest' },
  { label: 'Altele', value: 'other' },
]

/** Unitățile în care se ține stocul unei resurse; m3 se afișează m³. */
export const resourceUnitValues = ['L', 'kg', 't', 'm3', 'buc'] as const

export type ResourceUnitValue = (typeof resourceUnitValues)[number]

export const resourceUnitOptions: ReadonlyArray<{ label: string; value: ResourceUnitValue }> = [
  { label: 'L (litri)', value: 'L' },
  { label: 'kg', value: 'kg' },
  { label: 't (tone)', value: 't' },
  { label: 'm³', value: 'm3' },
  { label: 'buc (bucăți)', value: 'buc' },
]

/** Unitatea pentru afișare lângă o cantitate: „m3” devine „m³”, restul rămân la fel. */
export function resourceUnitLabel(unit: string | null | undefined): string {
  if (!unit) return ''
  return unit === 'm3' ? 'm³' : unit
}

/** Unitatea implicită când alegi categoria (o poți schimba). */
export const defaultUnitByCategory: Record<ResourceCategoryValue, ResourceUnitValue> = {
  fuel: 'L',
  fertilizer: 'kg',
  pesticide: 'L',
  seed: 'kg',
  water: 'm3',
  harvest: 't',
  other: 'buc',
}

const nonNegativeNumber = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} este obligatorie.`)
    .refine((value) => !Number.isNaN(Number(value)), {
      message: `${label} trebuie să fie numerică.`,
    })
    .refine((value) => Number(value) >= 0, {
      message: `${label} trebuie să fie mai mare sau egală cu 0.`,
    })

export const resourceFormSchema = z.object({
  name: z.string().trim().min(1, 'Numele resursei este obligatoriu.'),
  category: z.enum(resourceCategoryValues, { message: 'Alege categoria resursei.' }),
  unit: z.enum(resourceUnitValues, { message: 'Alege unitatea.' }),
  // Cantitatea și prețul nu sunt pe formular: stocul vine din mișcări, iar prețul mediu se
  // calculează din achiziții (T50).
  minimumQuantity: nonNegativeNumber('Cantitatea minimă'),
  notes: z.string().trim(),
})

/** Resursa cu mișcări își păstrează unitatea, chiar dacă e una veche, din afara listei (T137). */
export const resourceWithMovementsSchema = resourceFormSchema.extend({ unit: z.string() })

export type ResourceFormValues = z.infer<typeof resourceFormSchema>
/** Starea formularului: categoria și unitatea pot fi încă nealese. */
export type ResourceFormState = Omit<ResourceFormValues, 'category' | 'unit'> & {
  category: ResourceCategoryValue | ''
  unit: string
}
export type ResourceFormErrors = Partial<Record<keyof ResourceFormValues, string>>
