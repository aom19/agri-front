import type { FieldOperation } from '../../api/fieldOperation.api'

// Afișează o durată doar în ore și minute (fără zile), ex: "26 h 30 min".
export function formatHoursAndMinutes(durationMs: number) {
  const totalMinutes = Math.round(durationMs / 60000)
  if (totalMinutes <= 0) return '-'

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  if (minutes === 0) return `${hours} h`
  return `${hours} h ${minutes} min`
}

/** Ore cu zecimale afișate ca „7 h 30 min”. */
export function formatHours(hours: number | null | undefined) {
  if (hours == null || hours <= 0) return '-'
  return formatHoursAndMinutes(hours * 3_600_000)
}

/**
 * Timpul estimat de lucru, din planificare și programul operatorului (T60): „24 h în 3 zile”.
 * Fără ore calculate de API, durata intervalului planificat; null fără ambele capete.
 */
export function estimatedWorkTime(operation: FieldOperation) {
  if (operation.planned_work_hours != null && operation.planned_work_hours > 0) {
    const hours = formatHours(operation.planned_work_hours)
    const days = operation.planned_work_days ?? 1
    return days > 1 ? `${hours} în ${days} zile` : hours
  }
  if (!operation.planned_start_at || !operation.planned_end_at) return null
  const start = new Date(operation.planned_start_at).getTime()
  const end = new Date(operation.planned_end_at).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null
  return formatHoursAndMinutes(end - start)
}

/**
 * Cu cât au depășit orele lucrate timpul estimat (ms); 0 dacă nu e depășită. Vine din API, din
 * zilele de lucru: noaptea dintre zile nu face lucrarea depășită (T60).
 */
export function getOverdueMs(operation: FieldOperation) {
  if (operation.status !== 'in_progress') return 0
  return Math.max(0, (operation.overdue_hours ?? 0) * 3_600_000)
}
