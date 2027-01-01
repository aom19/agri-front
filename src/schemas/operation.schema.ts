import { z } from 'zod'

// Aceleași coduri, grupe și nume ca domain.OperationType / domain.OperationGroup din agri-api.
export const operationGroupValues = [
  'soil_preparation',
  'seeding',
  'fertilization',
  'crop_protection',
  'maintenance',
  'harvesting',
  'transport',
] as const

export type OperationGroupValue = (typeof operationGroupValues)[number]

export const operationGroupOptions: ReadonlyArray<{ label: string; value: OperationGroupValue }> = [
  { label: 'Pregătire sol', value: 'soil_preparation' },
  { label: 'Semănat', value: 'seeding' },
  { label: 'Fertilizare', value: 'fertilization' },
  { label: 'Protecția plantelor', value: 'crop_protection' },
  { label: 'Întreținere', value: 'maintenance' },
  { label: 'Recoltare', value: 'harvesting' },
  { label: 'Transport', value: 'transport' },
]

// Lucrările, pe grupe, în ordinea de afișare. soil_preparation și spraying sunt codurile vechi,
// păstrate ca lucrări generice ale grupei lor.
export const operationTypeValues = [
  'plowing',
  'disking',
  'subsoiling',
  'seedbed_preparation',
  'residue_chopping',
  'soil_preparation',
  'seeding',
  'fertilization',
  'herbicide_application',
  'crop_treatment',
  'spraying',
  'hoeing',
  'irrigation',
  'harvesting',
  'mowing',
  'raking',
  'baling',
  'harvest_transport',
  'bale_transport',
  'supply_transport',
] as const

export type OperationTypeValue = (typeof operationTypeValues)[number]

export type OperationTypeOption = {
  label: string
  value: OperationTypeValue
  group: OperationGroupValue
}

export const operationTypeOptions: ReadonlyArray<OperationTypeOption> = [
  { label: 'Arat', value: 'plowing', group: 'soil_preparation' },
  { label: 'Discuit', value: 'disking', group: 'soil_preparation' },
  { label: 'Scarificat', value: 'subsoiling', group: 'soil_preparation' },
  { label: 'Pregătit pat germinativ', value: 'seedbed_preparation', group: 'soil_preparation' },
  { label: 'Tocat resturi', value: 'residue_chopping', group: 'soil_preparation' },
  { label: 'Altă lucrare a solului', value: 'soil_preparation', group: 'soil_preparation' },
  { label: 'Semănat', value: 'seeding', group: 'seeding' },
  { label: 'Fertilizat', value: 'fertilization', group: 'fertilization' },
  { label: 'Erbicidat', value: 'herbicide_application', group: 'crop_protection' },
  { label: 'Tratament (fungicid, insecticid)', value: 'crop_treatment', group: 'crop_protection' },
  { label: 'Altă stropire', value: 'spraying', group: 'crop_protection' },
  { label: 'Prășit', value: 'hoeing', group: 'maintenance' },
  { label: 'Irigat', value: 'irrigation', group: 'maintenance' },
  { label: 'Recoltat', value: 'harvesting', group: 'harvesting' },
  { label: 'Cosit', value: 'mowing', group: 'harvesting' },
  { label: 'Greblat', value: 'raking', group: 'harvesting' },
  { label: 'Balotat', value: 'baling', group: 'harvesting' },
  { label: 'Transport recoltă', value: 'harvest_transport', group: 'transport' },
  { label: 'Transport baloți', value: 'bale_transport', group: 'transport' },
  { label: 'Aprovizionare', value: 'supply_transport', group: 'transport' },
]

export const isOperationType = (value: string): value is OperationTypeValue =>
  (operationTypeValues as readonly string[]).includes(value)

export const isOperationGroup = (value: string): value is OperationGroupValue =>
  (operationGroupValues as readonly string[]).includes(value)

export const operationTypeLabel = (value: string | null | undefined) =>
  operationTypeOptions.find((option) => option.value === value)?.label ?? value ?? ''

export const operationGroupLabel = (value: string | null | undefined) =>
  operationGroupOptions.find((option) => option.value === value)?.label ?? value ?? ''

/** Grupa unei lucrări; un cod necunoscut nu are grupă. */
export const operationTypeGroup = (value: string | null | undefined) =>
  operationTypeOptions.find((option) => option.value === value)?.group

/** Lucrările grupei, în ordinea de afișare. */
export const operationTypesOfGroup = (group: OperationGroupValue) =>
  operationTypeOptions.filter((option) => option.group === group)

// ─── Filtrul „Tip operațiune”: o lucrare sau o grupă întreagă ─────────────────

/** Valoarea filtrului pentru o grupă întreagă; o lucrare are ca valoare chiar codul ei. */
export const operationGroupFilterValue = (group: OperationGroupValue) => `group:${group}`

/** Parametrii de cerere pentru valoarea filtrului: operation_type sau operation_group. */
export function operationFilterParams(value: string): {
  operation_type?: OperationTypeValue
  operation_group?: OperationGroupValue
} {
  if (value.startsWith('group:')) {
    const group = value.slice('group:'.length)
    return isOperationGroup(group) ? { operation_group: group } : {}
  }
  return isOperationType(value) ? { operation_type: value } : {}
}

/** Numele afișat al valorii filtrului: grupa („Recoltare, toate lucrările”) sau lucrarea. */
export function operationFilterLabel(value: string): string | undefined {
  const { operation_type, operation_group } = operationFilterParams(value)
  if (operation_group) return `${operationGroupLabel(operation_group)}, toate lucrările`
  if (operation_type) return operationTypeLabel(operation_type)
  return undefined
}

export const operationTemplateFormSchema = z.object({
  name: z.string().trim().min(1, 'Numele template-ului este obligatoriu.'),
  operationType: z.enum(operationTypeValues, { message: 'Tipul operațiunii este obligatoriu.' }),
  unit: z.string().trim().min(1, 'Unitatea de lucru este obligatorie.'),
  description: z.string().trim(),
  cropId: z.string().trim(),
  // hibridul pentru care e scris template-ul; gol = toți hibrizii culturii
  cropVarietyId: z.string().trim(),
})

// în formular tipul poate fi încă nealeas ('')
export type OperationTemplateFormValues = Omit<
  z.infer<typeof operationTemplateFormSchema>,
  'operationType'
> & { operationType: OperationTypeValue | '' }
export type OperationTemplateFormErrors = Partial<Record<keyof OperationTemplateFormValues, string>>
