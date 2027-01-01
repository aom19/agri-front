import type { FieldOperation } from '../../api/fieldOperation.api'

/** Cât e gata din lucrare (T60): din „Opresc pentru azi”; 100 la finalizare. */
export function operationProgress(operation: FieldOperation | undefined) {
  if (!operation) return 0
  if (operation.status === 'completed') return 100
  return operation.progress_percent ?? 0
}
