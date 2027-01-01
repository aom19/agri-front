import type {
  ConflictResource,
  FieldOperationConflict,
  FieldOperationConflictParams,
  WorkCheckParams,
} from '../../api/fieldOperation.api'
import { formatDateTime, formatTime } from '../../utils/dateFormat'
import { toIsoOrNull, type FieldOperationFormState } from './formState'

const RESOURCE_LABELS: Record<ConflictResource, string> = {
  operator: 'operatorul',
  machine: 'mașina',
  implement: 'echipamentul',
}

/** „operatorul și mașina” */
export function conflictResourcesLabel(resources: ConflictResource[]) {
  return resources.map((r) => RESOURCE_LABELS[r]).join(' și ')
}

/** Resursele comune, cu nume când le avem: „operatorul Ion Pop și mașina JD 6R”. */
export function conflictSharedLabel(conflict: FieldOperationConflict) {
  if (!conflict.shared?.length) return conflictResourcesLabel(conflict.resources)
  return conflict.shared.map((item) => `${RESOURCE_LABELS[item.kind]} ${item.name}`).join(' și ')
}

/** Intervalul ocupat de cealaltă lucrare: „20.10.2026 08:00 – 12:00”. */
export function conflictInterval(conflict: FieldOperationConflict) {
  const sameDay =
    new Date(conflict.start_at).toDateString() === new Date(conflict.end_at).toDateString()
  const end = sameDay ? formatTime(conflict.end_at) : formatDateTime(conflict.end_at)
  return `${formatDateTime(conflict.start_at)} – ${end}`
}

/** „#12 Pregătire sol – Tarla Mare (în lucru), 20.10.2026 08:00 – 12:00: operatorul și mașina” */
export function describeConflict(conflict: FieldOperationConflict) {
  const status =
    conflict.status !== 'in_progress'
      ? ''
      : conflict.working === false
        ? ' (în lucru, oprită pentru azi)'
        : ' (în lucru)'
  return `#${conflict.operation_id} ${conflict.operation_type_name} – ${conflict.field_name}${status}, ${conflictInterval(conflict)}: ${conflictSharedLabel(conflict)}`
}

/** Valorile alese în toate echipajele, fără goluri și fără dubluri, separate prin virgulă. */
function crewValues(
  state: FieldOperationFormState,
  key: 'operator_id' | 'machine_id' | 'implement_id'
) {
  const values = [state[key], ...state.support_crews.map((crew) => crew[key])].filter(Boolean)
  return [...new Set(values)].join(',')
}

/**
 * Parametrii verificării din formular, cu resursele tuturor echipajelor; null când nu e nimic de
 * verificat (fără dată de început, fără resurse sau lucrare închisă).
 */
export function conflictParamsFromForm(
  state: FieldOperationFormState,
  operationId?: number | null
): FieldOperationConflictParams | null {
  if (state.status !== 'planned' && state.status !== 'in_progress') return null
  const start = toIsoOrNull(state.planned_start_at)
  const operators = crewValues(state, 'operator_id')
  const machines = crewValues(state, 'machine_id')
  const implementsIds = crewValues(state, 'implement_id')
  if (!start || (!operators && !machines && !implementsIds)) return null
  const end = toIsoOrNull(state.planned_end_at)
  return {
    planned_start_at: start,
    ...(end ? { planned_end_at: end } : {}),
    ...(operationId ? { exclude_id: operationId } : {}),
    ...(operators ? { operator_id: operators } : {}),
    ...(machines ? { machine_id: machines } : {}),
    ...(implementsIds ? { implement_id: implementsIds } : {}),
  }
}

/** Parametrii verificării față de cultura de pe teren; null până se aleg terenul, cultura și data. */
export function workCheckParams(
  state: FieldOperationFormState,
  operationId?: number | null
): WorkCheckParams | null {
  if (state.status !== 'planned' && state.status !== 'in_progress') return null
  const start = toIsoOrNull(state.planned_start_at)
  if (!start || !state.field_id || !state.field_crop_id) return null
  if (!state.operation_template_id && !state.operation_type) return null
  const area = Number(state.area_planned_ha)
  return {
    field_id: state.field_id,
    field_crop_id: Number(state.field_crop_id),
    planned_start_at: start,
    ...(state.operation_template_id
      ? { operation_template_id: Number(state.operation_template_id) }
      : { operation_type: state.operation_type }),
    ...(area > 0 ? { area_ha: area } : {}),
    ...(operationId ? { exclude_id: operationId } : {}),
  }
}
