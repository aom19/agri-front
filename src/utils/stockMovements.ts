import type {
  ManualStockMovementReason,
  StockMovement,
  StockMovementReason,
} from '../api/stockMovement.api'

type ChipColor = 'success' | 'warning' | 'info' | 'secondary' | 'default'

/** Eticheta, culoarea și explicația fiecărui motiv, ca în API (domain.StockMovementReason). */
export const stockMovementReasonMeta: Record<
  StockMovementReason,
  { label: string; color: ChipColor; hint: string }
> = {
  purchase: {
    label: 'Achiziție',
    color: 'success',
    hint: 'Intră în stoc la prețul de cumpărare și recalculează prețul mediu.',
  },
  sale: {
    label: 'Vânzare',
    color: 'info',
    hint: 'Iese din stoc la prețul mediu; prețul de vânzare rămâne pe document.',
  },
  consumption: {
    label: 'Consum',
    color: 'warning',
    hint: 'Ieșire în afara unei lucrări (consumul lucrărilor se scade la finalizare).',
  },
  return: { label: 'Retur de la lucrare', color: 'default', hint: '' },
  refuel: { label: 'Alimentare', color: 'default', hint: '' },
  harvest: {
    label: 'Recoltă',
    color: 'secondary',
    hint: 'Produs intrat în stoc din câmp (ex. paie), la prețul mediu.',
  },
  inventory: {
    label: 'Inventar',
    color: 'default',
    hint: 'Introduci nivelul numărat; diferența se înregistrează la prețul mediu.',
  },
}

/** Motivele din formular, în ordinea butoanelor. */
export const manualStockMovementReasons: ManualStockMovementReason[] = [
  'purchase',
  'sale',
  'consumption',
  'harvest',
  'inventory',
]

/** Motivul cu articol, pentru butonul și confirmarea anulării („Anulează achiziția”). */
export function reversibleNoun(reason: StockMovementReason): string {
  return reason === 'sale' ? 'vânzarea' : 'achiziția'
}

export function hasDocumentPrice(reason: StockMovementReason): boolean {
  return reason === 'purchase' || reason === 'sale'
}

/** Direcția obișnuită a motivului: +1 intră, -1 iese, 0 fixează nivelul (inventar). */
export function reasonDirection(reason: StockMovementReason): 1 | -1 | 0 {
  if (reason === 'inventory') return 0
  return reason === 'purchase' || reason === 'harvest' || reason === 'return' ? 1 : -1
}

const round = (value: number, digits: number) => {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

/**
 * Prețul mediu ponderat după o intrare (delta > 0) sau o ieșire (delta < 0) cu costul ei, ca în
 * API: (stoc × preț mediu + cantitate × preț) / (stoc + cantitate), rotunjit la 4 zecimale.
 */
export function weightedAverage(
  stock: number,
  average: number,
  delta: number,
  cost: number
): number {
  const resulting = stock + delta
  if (resulting <= 0) return round(delta > 0 ? cost : average, 4)
  if (stock <= 0) return round(cost, 4)
  return round(Math.max((stock * average + delta * cost) / resulting, 0), 4)
}

/** Stocul după mișcare: intrarea adună, ieșirea scade, inventarul fixează nivelul. */
export function resultingQuantity(
  reason: StockMovementReason,
  current: number,
  quantity: number
): number {
  const direction = reasonDirection(reason)
  return direction === 0 ? quantity : round(current + direction * quantity, 4)
}

/** Marja unei vânzări: totalul de vânzare minus costul ieșirii la prețul mediu. */
export function saleMargin(movement: Pick<StockMovement, 'document_total' | 'total_cost'>) {
  if (movement.document_total == null || movement.total_cost == null) return null
  return round(movement.document_total - movement.total_cost, 2)
}

/** O achiziție sau o vânzare se poate anula o singură dată; anularea nu se anulează. */
export function canReverse(movement: StockMovement): boolean {
  return (
    hasDocumentPrice(movement.reason) && movement.reversal_of_id == null && !movement.reversed_by_id
  )
}

/** Ziua de azi (locală), YYYY-MM-DD, pentru câmpul de dată. */
export function todayISO(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
