import type { AuditEntry } from '../../../api/audit.types'
import type { DataScope } from '../../../api/roles.api'
import { implementTypeOptions } from '../../../schemas/implement.schema'
import { operationTypeLabel } from '../../../schemas/operation.schema'
import { resourceUnitLabel } from '../../../schemas/resource.schema'
import { auditStatusLabels } from '../../../utils/auditLabels'
import { formatDateTime, formatIsoDay } from '../../../utils/dateFormat'
import { resourceCategoryLabel } from '../../../utils/resourceCategories'
import {
  formatLei,
  formatSignedQuantity,
  formatStockQuantity,
  stockMovementReasonMeta,
} from '../../../utils/stockMovements'
import { formatHours } from '../../field-operations/schedule'
import { dataScopeLabels, permissionLabel } from '../roles/rolePermissions'

/** Numele din spatele id-urilor păstrate în jurnal; lipsesc pentru ce s-a șters între timp. */
export type AuditLookups = {
  resources: Map<number, { name: string; unit: string }>
  roles: Map<number, string>
  packages: Map<number, string>
  /** Unitatea producției, după numele culturii (așa apare cultura în jurnal). */
  cropUnits: Map<string, string>
}

export type AuditChange = { label: string; value: string }

type Context = { unit: string; cropUnit: string; lookups: AuditLookups }
type Formatter = (value: unknown, context: Context) => string
type ChangeField = { label: string; format: Formatter }

const text: Formatter = (value) => String(value).trim()
const number =
  (suffix = ''): Formatter =>
  (value) =>
    typeof value === 'number' ? `${formatStockQuantity(value)}${suffix}` : String(value)
const dateTime: Formatter = (value) => formatDateTime(String(value), String(value))
// o zi calendaristică: se ia data din text, ca fusul orar să nu o mute cu o zi
const day: Formatter = (value) => formatIsoDay(String(value).slice(0, 10), String(value))
const yesNo: Formatter = (value) => (value ? 'Da' : 'Nu')
const reference: Formatter = (value) => `#${value}`
const withUnit = (value: string, unit: string) => (unit ? `${value} ${unit}` : value)
const quantity: Formatter = (value, { unit }) => withUnit(formatStockQuantity(Number(value)), unit)
const price: Formatter = (value, { unit }) =>
  unit ? `${formatLei(Number(value))}/${unit}` : formatLei(Number(value))

const permissionList: Formatter = (value) =>
  Array.isArray(value)
    ? value.map((name) => permissionLabel(String(name))).join(', ')
    : String(value)

const movementTypeLabels: Record<string, string> = {
  in: 'Intrare',
  out: 'Ieșire',
  adjustment: 'Ajustare',
}

/** Câmpurile scrise de API în `changes`, în ordinea în care se afișează. */
const changeFields: Record<string, ChangeField> = {
  name: { label: 'Nume', format: text },
  code: { label: 'Cod', format: text },
  // echipamentele au tip; celelalte entități cu tip au câmpuri separate
  type: {
    label: 'Tip',
    format: (value) =>
      implementTypeOptions.find((option) => option.value === value)?.label ?? String(value),
  },
  email: { label: 'E-mail', format: text },
  role_id: {
    label: 'Rol',
    format: (value, { lookups }) => lookups.roles.get(Number(value)) ?? `#${value}`,
  },
  data_scope: {
    label: 'Ce date vede',
    format: (value) => dataScopeLabels[value as DataScope] ?? String(value),
  },
  permissions: { label: 'Permisiuni', format: permissionList },
  added_permissions: { label: 'Permisiuni adăugate', format: permissionList },
  removed_permissions: { label: 'Permisiuni scoase', format: permissionList },
  email_confirmed: { label: 'E-mail confirmat', format: yesNo },
  temporary_password: { label: 'Parolă temporară', format: yesNo },
  status: {
    label: 'Status',
    format: (value) => auditStatusLabels[String(value)] ?? String(value),
  },
  crop: { label: 'Cultură', format: text },
  field: { label: 'Teren', format: text },
  season: { label: 'Sezon', format: text },
  production_total: {
    label: 'Producție',
    format: (value, { cropUnit }) => withUnit(formatStockQuantity(Number(value)), cropUnit),
  },
  start_date: { label: 'Început', format: day },
  end_date: { label: 'Sfârșit', format: day },
  is_active: { label: 'Sezon activ', format: yesNo },
  closed_at: { label: 'Închisă la', format: day },
  count: { label: 'Terenuri importate', format: number() },
  area_ha: { label: 'Suprafață', format: number(' ha') },
  package_id: {
    label: 'Pachet',
    format: (value, { lookups }) => lookups.packages.get(Number(value)) ?? `#${value}`,
  },
  steps: { label: 'Lucrări în pachet', format: number() },
  operation_type: { label: 'Tip lucrare', format: (value) => operationTypeLabel(String(value)) },
  planned_start_at: { label: 'Început planificat', format: dateTime },
  planned_end_at: { label: 'Sfârșit planificat', format: dateTime },
  planned_work_hours: { label: 'Ore planificate', format: (value) => formatHours(Number(value)) },
  worked_hours: { label: 'Ore lucrate', format: (value) => formatHours(Number(value)) },
  exceeded_by_minutes: {
    label: 'Depășire',
    format: (value) => formatHours(Number(value) / 60),
  },
  session_id: { label: 'Zi de lucru', format: reference },
  started_at: { label: 'Început', format: dateTime },
  ended_at: { label: 'Sfârșit', format: dateTime },
  progress_percent: { label: 'Progres', format: number('%') },
  area_completed_ha: { label: 'Suprafață lucrată', format: number(' ha') },
  fuel_used_l: { label: 'Combustibil', format: number(' L') },
  machine_hours: { label: 'Ore mașină', format: number(' h') },
  movements: { label: 'Mișcări de stoc', format: number() },
  machine: { label: 'Mașină', format: text },
  machine_id: { label: 'Mașină', format: reference },
  resource_id: {
    label: 'Resursă',
    format: (value, { lookups }) => lookups.resources.get(Number(value))?.name ?? `#${value}`,
  },
  seed_resource_id: {
    label: 'Sămânță folosită',
    format: (value, { lookups }) => lookups.resources.get(Number(value))?.name ?? `#${value}`,
  },
  harvested_quantity: { label: 'Producția lucrării', format: number('') },
  replace_variety: { label: 'Hibridul culturii', format: () => 'schimbat după sămânță' },
  liters: { label: 'Cantitate', format: number(' L') },
  refueled_at: { label: 'Alimentat la', format: dateTime },
  hour_meter: { label: 'Ore la bord', format: number(' h') },
  movement_type: {
    label: 'Tip mișcare',
    format: (value) => movementTypeLabels[String(value)] ?? String(value),
  },
  reason: {
    label: 'Motiv',
    format: (value) =>
      stockMovementReasonMeta[value as keyof typeof stockMovementReasonMeta]?.label ??
      String(value),
  },
  quantity_delta: {
    label: 'Cantitate',
    format: (value, { unit }) => withUnit(formatSignedQuantity(Number(value)), unit),
  },
  resulting_quantity: { label: 'Stoc după mișcare', format: quantity },
  document_unit_price: { label: 'Preț pe document', format: price },
  average_price: { label: 'Preț mediu', format: price },
  reversal_of_id: { label: 'Anulează mișcarea', format: reference },
  category: { label: 'Categorie', format: (value) => resourceCategoryLabel(String(value)) },
  unit: { label: 'Unitate', format: (value) => resourceUnitLabel(String(value)) },
  minimum_quantity: { label: 'Stoc minim', format: quantity },
  notes: { label: 'Observații', format: text },
  farm_name: { label: 'Numele fermei', format: text },
  weather_location_name: { label: 'Localitate meteo', format: text },
  weather_latitude: { label: 'Latitudine meteo', format: number('°') },
  weather_longitude: { label: 'Longitudine meteo', format: number('°') },
  map_center_latitude: { label: 'Latitudine hartă', format: number('°') },
  map_center_longitude: { label: 'Longitudine hartă', format: number('°') },
  map_zoom: { label: 'Zoom hartă', format: number() },
  work_day_start: { label: 'Începutul zilei de lucru', format: text },
  work_hours_per_day: { label: 'Ore de lucru pe zi', format: number(' h') },
}

const fieldOrder = new Map(Object.keys(changeFields).map((key, index) => [key, index]))
/** Câmpurile necunoscute rămân la sfârșit. */
const orderOf = (key: string) => fieldOrder.get(key) ?? fieldOrder.size

const isEmpty = (value: unknown) =>
  value == null || (typeof value === 'string' && value.trim() === '')

/** Un câmp pe care interfața nu îl cunoaște încă: cheia și valoarea, fără acolade. */
const unknownField = (key: string): ChangeField => ({
  label: key,
  format: (value) => (typeof value === 'object' ? JSON.stringify(value) : String(value)),
})

/**
 * Modificările unei intrări ca listă „câmp: valoare” (T108). Câmpurile goale nu apar, iar perechea
 * `old_x` / `x` devine „vechi → nou” când valoarea chiar s-a schimbat.
 */
export function auditChanges(
  entry: Pick<AuditEntry, 'entity_type' | 'entity_id' | 'changes'>,
  lookups: AuditLookups
): AuditChange[] {
  const changes = entry.changes ?? {}
  const resourceId = Number(entry.entity_type === 'stock' ? entry.entity_id : changes.resource_id)
  const unit =
    typeof changes.unit === 'string' ? changes.unit : lookups.resources.get(resourceId)?.unit
  const context: Context = {
    unit: resourceUnitLabel(unit),
    cropUnit: lookups.cropUnits.get(String(changes.crop)) ?? '',
    lookups,
  }

  const keys = new Set(Object.keys(changes).map((key) => key.replace(/^old_/, '')))
  // numele mașinii spune tot; id-ul rămâne doar dacă numele lipsește
  if (!isEmpty(changes.machine)) keys.delete('machine_id')

  return [...keys]
    .sort((a, b) => orderOf(a) - orderOf(b))
    .flatMap((key) => {
      const { label, format } = changeFields[key] ?? unknownField(key)
      const show = (value: unknown) => (isEmpty(value) ? '' : format(value, context))
      const before = show(changes[`old_${key}`])
      const after = show(changes[key])
      if (!before && !after) return []
      if (!before || before === after) return [{ label, value: after }]
      // statusul nu poate lipsi: un status gol înseamnă că cererea nu l-a schimbat
      if (!after && key === 'status') return [{ label, value: before }]
      return [{ label, value: `${before} → ${after || '-'}` }]
    })
}

/** Numele entității: cel din API sau, pentru entitățile fără nume acolo, cel din modificări. */
export function auditEntryName(entry: AuditEntry): string {
  const name = entry.entity_name?.trim()
  if (name) return name
  if (entry.entity_type === 'settings') return 'Setările fermei'
  if (entry.action === 'import') return 'Import din fișier'
  const { name: ownName, machine, crop, field } = entry.changes ?? {}
  const parts = [ownName ?? machine ?? crop, field].filter((part) => !isEmpty(part))
  return parts.length > 0 ? parts.join(' - ') : `#${entry.entity_id}`
}
