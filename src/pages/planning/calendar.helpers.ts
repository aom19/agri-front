import dayjs, { type Dayjs } from 'dayjs'
import type {
  FieldOperation,
  FieldOperationSchedulePayload,
  SupportCrewRole,
} from '../../api/fieldOperation.api'
import { plannedDates } from '../../utils/weather'

/** Rândurile calendarului: pe operatori sau pe utilaje. */
export type CalendarMode = 'operators' | 'machines'

/** Cheia rândului pentru lucrările fără operator (sau fără utilaj) în niciun echipaj. */
export const UNASSIGNED_ROW = 'unassigned'

export type CalendarRole = 'main' | SupportCrewRole

export type CalendarEntry = { operation: FieldOperation; role: CalendarRole }

export type CalendarRow = {
  key: string
  /** id-ul operatorului sau al utilajului; null pentru rândul „Neatribuit”. */
  resourceId: number | null
  label: string
  detail?: string
  entries: CalendarEntry[]
}

type Resource = { id: number; label: string; detail?: string; active: boolean }

/** Lunea săptămânii în care cade ziua dată. */
export function mondayOf(date: Dayjs): Dayjs {
  const day = date.startOf('day')
  return day.subtract((day.day() + 6) % 7, 'day')
}

/** Cele 7 zile (YYYY-MM-DD) ale săptămânii care începe luni. */
export function weekDates(monday: Dayjs): string[] {
  return Array.from({ length: 7 }, (_, i) => monday.add(i, 'day').format('YYYY-MM-DD'))
}

/** Zilele planificate ale lucrării (YYYY-MM-DD), de la început la sfârșit. */
export function operationDates(operation: FieldOperation): string[] {
  return operation.planned_start_at
    ? plannedDates(operation.planned_start_at, operation.planned_end_at)
    : []
}

/** Resursele lucrării în modul dat, din toate echipajele, cu rolul fiecăreia. */
function operationResources(operation: FieldOperation, mode: CalendarMode) {
  const key = mode === 'operators' ? 'operator_id' : 'machine_id'
  const resources: { id: number; role: CalendarRole }[] = []
  const main = operation[key]
  if (main != null) resources.push({ id: main, role: 'main' })
  for (const crew of operation.support_crews ?? []) {
    const id = crew[key]
    if (id != null) resources.push({ id, role: crew.role })
  }
  return resources
}

/**
 * Rândurile calendarului: fiecare resursă activă (și cele inactive care au totuși lucrări), cu
 * lucrările în care apare în oricare echipaj; primul, „Neatribuit”, dacă are lucrări.
 */
export function buildRows(
  mode: CalendarMode,
  operations: FieldOperation[],
  resources: Resource[]
): CalendarRow[] {
  const byId = new Map<number, CalendarEntry[]>()
  const unassigned: CalendarEntry[] = []
  for (const operation of operations) {
    const used = operationResources(operation, mode)
    if (used.length === 0) unassigned.push({ operation, role: 'main' })
    for (const { id, role } of used) {
      byId.set(id, [...(byId.get(id) ?? []), { operation, role }])
    }
  }
  const rows: CalendarRow[] = resources
    .filter((resource) => resource.active || byId.has(resource.id))
    .sort((a, b) => a.label.localeCompare(b.label, 'ro'))
    .map((resource) => ({
      key: `${mode}-${resource.id}`,
      resourceId: resource.id,
      label: resource.label,
      detail: resource.detail,
      entries: byId.get(resource.id) ?? [],
    }))
  if (unassigned.length > 0) {
    rows.unshift({
      key: UNASSIGNED_ROW,
      resourceId: null,
      label: mode === 'operators' ? 'Fără operator' : 'Fără utilaj',
      entries: unassigned,
    })
  }
  return rows
}

/** Intervalul lucrării mutat cu `days` zile, cu aceleași ore. */
export function shiftSchedule(
  operation: FieldOperation,
  days: number
): FieldOperationSchedulePayload {
  const start = dayjs(operation.planned_start_at).add(days, 'day')
  const end = operation.planned_end_at ? dayjs(operation.planned_end_at).add(days, 'day') : null
  return {
    planned_start_at: start.toISOString(),
    planned_end_at: end ? end.toISOString() : null,
  }
}

/** Câte zile separă două date YYYY-MM-DD (pozitiv = mai târziu). */
export function daysBetween(from: string, to: string): number {
  return dayjs(to).diff(dayjs(from), 'day')
}

/** Orele lucrării în ziua dată: „07:00–15:00”, „de la 07:00”, „până la 15:00” sau „toată ziua”. */
export function dayTimes(operation: FieldOperation, date: string): string {
  const dates = operationDates(operation)
  const start = dayjs(operation.planned_start_at).format('HH:mm')
  const end = operation.planned_end_at ? dayjs(operation.planned_end_at).format('HH:mm') : null
  const first = date === dates[0]
  const last = date === dates[dates.length - 1]
  if (first && last) return end ? `${start}–${end}` : `de la ${start}`
  if (first) return `de la ${start}`
  if (last) return end ? `până la ${end}` : 'toată ziua'
  return 'toată ziua'
}

/** Începutul și sfârșitul implicite pentru o lucrare nouă în ziua dată, după programul fermei. */
export function defaultWindow(date: string, dayStart = '07:00', hours = 8) {
  const start = dayjs(`${date}T${dayStart}`)
  return {
    start: start.format('YYYY-MM-DDTHH:mm'),
    end: start.add(hours, 'hour').format('YYYY-MM-DDTHH:mm'),
  }
}
