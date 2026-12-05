import type { StockMovement } from '../../api/stockMovement.api'

export type DocumentGroup = { key: string; items: StockMovement[]; total: number }

/**
 * Grupează rândurile consecutive ale aceluiași document (același număr, partener și dată), ca o
 * factură cu mai multe produse să apară împreună. Rândurile fără număr de document rămân
 * separate; totalul grupului e suma totalurilor din document.
 */
export function documentGroups(movements: StockMovement[]): DocumentGroup[] {
  const groups: DocumentGroup[] = []
  for (const movement of movements) {
    const key = movement.document_number
      ? `${movement.document_number}|${movement.counterparty}|${movement.operation_date}|${movement.reversal_of_id ? 'r' : ''}`
      : `id:${movement.id}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push(movement)
      last.total = Math.round((last.total + (movement.document_total ?? 0)) * 100) / 100
    } else {
      groups.push({ key, items: [movement], total: movement.document_total ?? 0 })
    }
  }
  // cheile trebuie să fie unice în listă (același document poate reapărea după alte rânduri)
  return groups.map((group, index) => ({ ...group, key: `${group.key}#${index}` }))
}
