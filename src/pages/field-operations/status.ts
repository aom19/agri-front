import type { FieldOperationStatus } from '../../api/fieldOperation.api'

export const statusLabels: Record<FieldOperationStatus, string> = {
  planned: 'Planificată',
  in_progress: 'În lucru',
  completed: 'Finalizată',
  canceled: 'Anulată',
}

/** „În lucru · 40%”: statusul cu progresul pentru o lucrare în lucru (T60). */
export function operationStatusLabel(operation: {
  status: FieldOperationStatus
  progress_percent?: number
}) {
  if (operation.status !== 'in_progress') return statusLabels[operation.status]
  return `${statusLabels.in_progress} · ${operation.progress_percent ?? 0}%`
}
