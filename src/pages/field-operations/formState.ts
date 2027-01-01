import type {
  FieldOperation,
  FieldOperationPayload,
  SupportCrewRole,
} from '../../api/fieldOperation.api'
import type { FieldCrop } from '../../api/crops.api'
import type { OperationTypeValue } from '../../schemas/operation.schema'

/** Un echipaj de sprijin în formular; `key` îl identifică în listă, `id` e al celui salvat. */
export type SupportCrewFormState = {
  key: string
  id?: number
  role: SupportCrewRole
  machine_id: string
  implement_id: string
  operator_id: string
}

let crewKey = 0
/** Un echipaj de sprijin nou, gol, cu rolul dat. */
export function newSupportCrew(role: SupportCrewRole = 'transport'): SupportCrewFormState {
  crewKey += 1
  return { key: `new-${crewKey}`, role, machine_id: '', implement_id: '', operator_id: '' }
}

export type FieldOperationFormState = {
  field_id: string
  // filtrează template-urile; cu template ales, tipul operațiunii este al template-ului
  operation_type: OperationTypeValue | ''
  operation_template_id: string
  machine_id: string
  implement_id: string
  operator_id: string
  /** Echipajele de sprijin (transport, aprovizionare); câmpurile de mai sus sunt ale celui principal. */
  support_crews: SupportCrewFormState[]
  planned_start_at: string
  planned_end_at: string
  area_planned_ha: string
  notes: string
  status: FieldOperation['status']
  /** Cultura pe teren, obligatorie (T150). Implicit: cultura deschisă a terenului. */
  field_crop_id: string
}

export type FieldOperationFormErrors = Partial<Record<keyof FieldOperationFormState, string>>

export type FieldOperationFormMode = 'create' | 'edit' | 'view'

/**
 * Statusurile alese din formular (T97): o lucrare nouă e planificată, iar una planificată poate fi
 * doar anulată (și invers). Pornirea și finalizarea au butoanele lor, care scad stocul și
 * înregistrează orele; o lucrare în lucru sau finalizată își păstrează statusul în formular.
 */
export function formStatusOptions(
  mode: FieldOperationFormMode,
  status: FieldOperation['status']
): FieldOperation['status'][] {
  if (mode === 'create') return ['planned']
  if (status === 'planned' || status === 'canceled') return ['planned', 'canceled']
  return [status]
}

/** O lucrare finalizată sau anulată: din formular i se schimbă doar notele (T133). */
export const isClosedOperation = (status: FieldOperation['status'] | null | undefined) =>
  status === 'completed' || status === 'canceled'

export const initialFieldOperationFormState: FieldOperationFormState = {
  field_id: '',
  operation_type: '',
  operation_template_id: '',
  machine_id: '',
  implement_id: '',
  operator_id: '',
  support_crews: [],
  planned_start_at: '',
  planned_end_at: '',
  area_planned_ha: '',
  notes: '',
  status: 'planned',
  field_crop_id: '',
}

export function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function toIsoOrNull(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function fieldOperationToFormState(item: FieldOperation): FieldOperationFormState {
  return {
    field_id: item.field_id,
    operation_type: item.operation_type,
    operation_template_id: item.operation_template_id ? String(item.operation_template_id) : '',
    machine_id: item.machine_id ? String(item.machine_id) : '',
    implement_id: item.implement_id ? String(item.implement_id) : '',
    operator_id: item.operator_id ? String(item.operator_id) : '',
    support_crews: (item.support_crews ?? []).map((crew) => ({
      key: `crew-${crew.id}`,
      id: crew.id,
      role: crew.role,
      machine_id: crew.machine_id ? String(crew.machine_id) : '',
      implement_id: crew.implement_id ? String(crew.implement_id) : '',
      operator_id: crew.operator_id ? String(crew.operator_id) : '',
    })),
    planned_start_at: toDateTimeLocal(item.planned_start_at),
    planned_end_at: toDateTimeLocal(item.planned_end_at),
    area_planned_ha: item.area_planned_ha != null ? String(item.area_planned_ha) : '',
    notes: item.notes ?? '',
    status: item.status,
    field_crop_id: item.field_crop_id ? String(item.field_crop_id) : '',
  }
}

export function formStateToPayload(state: FieldOperationFormState): FieldOperationPayload {
  return {
    field_id: state.field_id,
    operation_type: state.operation_template_id ? null : state.operation_type || null,
    operation_template_id: state.operation_template_id ? Number(state.operation_template_id) : null,
    machine_id: state.machine_id ? Number(state.machine_id) : null,
    implement_id: state.implement_id ? Number(state.implement_id) : null,
    operator_id: state.operator_id ? Number(state.operator_id) : null,
    support_crews: state.support_crews.map((crew) => ({
      ...(crew.id ? { id: crew.id } : {}),
      role: crew.role,
      machine_id: crew.machine_id ? Number(crew.machine_id) : null,
      implement_id: crew.implement_id ? Number(crew.implement_id) : null,
      operator_id: crew.operator_id ? Number(crew.operator_id) : null,
    })),
    planned_start_at: toIsoOrNull(state.planned_start_at),
    planned_end_at: toIsoOrNull(state.planned_end_at),
    area_planned_ha: state.area_planned_ha ? Number(state.area_planned_ha) : null,
    notes: state.notes,
    status: state.status,
    // 0 = fără cultură: serverul o refuză, nu alege alta în locul utilizatorului
    field_crop_id: state.field_crop_id ? Number(state.field_crop_id) : 0,
  }
}

/**
 * Template-ul se potrivește culturii de pe teren (T150): e general (arat, fertilizat), al culturii
 * sau al hibridului ei. Cultura fără hibrid primește template-urile tuturor hibrizilor ei.
 */
export function templateFits(
  template: { crop_id?: number | null; crop_variety_id?: number | null },
  crop: Pick<FieldCrop, 'crop_id' | 'variety_id'> | null | undefined
): boolean {
  if (!template.crop_id) return true
  if (!crop || template.crop_id !== crop.crop_id) return false
  return (
    !template.crop_variety_id || !crop.variety_id || template.crop_variety_id === crop.variety_id
  )
}

/** Hectarele cu virgulă și cel mult două zecimale („5,25”, „500”). */
export function formatHa(value: number): string {
  return value.toLocaleString('ro-RO', { maximumFractionDigits: 2 })
}

/** Toleranța la rotunjire, ca pe server: suprafața terenului vine din poligon, cu multe zecimale. */
const AREA_TOLERANCE_HA = 0.005

/** fieldAreaHa: suprafața terenului ales; lucrarea nu o poate depăși (T105). */
export function validateFieldOperation(
  state: FieldOperationFormState,
  fieldAreaHa?: number | null
): FieldOperationFormErrors {
  const errors: FieldOperationFormErrors = {}
  if (!state.field_id) errors.field_id = 'Alege terenul.'
  else if (!state.field_crop_id) errors.field_crop_id = 'Lucrarea are nevoie de o cultură pe teren.'
  if (!state.operation_type) errors.operation_type = 'Alege tipul operațiunii.'
  const area = state.area_planned_ha ? Number(state.area_planned_ha) : null
  if (area != null && area < 0) {
    errors.area_planned_ha = 'Suprafața nu poate fi negativă.'
  } else if (area != null && fieldAreaHa != null && area > fieldAreaHa + AREA_TOLERANCE_HA) {
    errors.area_planned_ha = `Terenul are ${formatHa(fieldAreaHa)} ha; lucrarea nu poate fi mai mare.`
  }
  if (state.planned_start_at && state.planned_end_at) {
    if (new Date(state.planned_end_at) < new Date(state.planned_start_at)) {
      errors.planned_end_at = 'Sfârșitul trebuie să fie după start.'
    }
  }
  if (Object.keys(supportCrewProblems(state)).length > 0) {
    errors.support_crews = 'Verifică echipajele de sprijin.'
  }
  return errors
}

/**
 * Problemele echipajelor de sprijin, pe cheia echipajului: un echipaj fără utilaj și fără
 * operator, sau un utilaj, echipament ori operator ales deja în alt echipaj al lucrării.
 */
export function supportCrewProblems(state: FieldOperationFormState): Record<string, string> {
  const problems: Record<string, string> = {}
  const used = {
    machine: new Set(state.machine_id ? [state.machine_id] : []),
    implement: new Set(state.implement_id ? [state.implement_id] : []),
    operator: new Set(state.operator_id ? [state.operator_id] : []),
  }
  const labels = { machine: 'Utilajul', implement: 'Echipamentul', operator: 'Operatorul' }
  for (const crew of state.support_crews) {
    if (!crew.machine_id && !crew.operator_id && !crew.implement_id) {
      problems[crew.key] = 'Alege cel puțin un utilaj sau un operator.'
      continue
    }
    const picks = {
      machine: crew.machine_id,
      implement: crew.implement_id,
      operator: crew.operator_id,
    } as const
    for (const kind of ['machine', 'implement', 'operator'] as const) {
      const value = picks[kind]
      if (!value) continue
      if (used[kind].has(value)) {
        problems[crew.key] ??= `${labels[kind]} e deja în alt echipaj al lucrării.`
      }
      used[kind].add(value)
    }
  }
  return problems
}

/**
 * Lucrare nouă cu terenul din adresă (pagina terenului): suprafața se ia din teren, ca la
 * alegerea lui din listă (T94). Fără ea, estimarea și consumul din stoc ar fi 0.
 */
export function withFieldArea(
  state: FieldOperationFormState,
  fields: { id: string; area_ha?: number | null }[]
): FieldOperationFormState {
  if (!state.field_id || state.area_planned_ha) return state
  const area = fields.find((f) => f.id === state.field_id)?.area_ha
  return area == null ? state : { ...state, area_planned_ha: String(area) }
}
