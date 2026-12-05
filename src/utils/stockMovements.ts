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

const moneyFormat = new Intl.NumberFormat('ro-RO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const quantityFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 4 })
const signedQuantityFormat = new Intl.NumberFormat('ro-RO', {
  maximumFractionDigits: 4,
  signDisplay: 'exceptZero',
})

/** 1.234,50 */
export const formatMoney = (value: number) => moneyFormat.format(value)
/** 1.234,50 lei */
export const formatLei = (value: number) => `${moneyFormat.format(value)} lei`
/** 1.234,5 */
export const formatStockQuantity = (value: number) => quantityFormat.format(value)
/** +40 / −12,5 */
export const formatSignedQuantity = (value: number) => signedQuantityFormat.format(value)

/** Eticheta motivului, cu „Anulare …” pentru mișcările inverse. */
export function movementReasonLabel(
  movement: Pick<StockMovement, 'reason' | 'reason_label' | 'reversal_of_id'>
) {
  const label =
    movement.reason_label || stockMovementReasonMeta[movement.reason]?.label || movement.reason
  return movement.reversal_of_id ? `Anulare ${label.toLowerCase()}` : label
}

/** Efectul unei achiziții asupra prețului mediu: „7,20 → 7,40”; null dacă nu se cunoaște. */
export function averageEffect(
  movement: Pick<StockMovement, 'previous_average_price' | 'resulting_average_price'>
): string | null {
  if (movement.resulting_average_price == null) return null
  const after = formatMoney(movement.resulting_average_price)
  if (movement.previous_average_price == null || movement.previous_average_price <= 0)
    return `– → ${after}`
  return `${formatMoney(movement.previous_average_price)} → ${after}`
}

/** Marja în procente din totalul vânzării; null fără total. */
export function marginPercent(margin: number | null, total: number | null | undefined) {
  if (margin == null || total == null || total === 0) return null
  return Math.round((margin / total) * 1000) / 10
}

export type StockStatus = 'ok' | 'low' | 'out'

/** Starea stocului: epuizat (nimic), sub minim (la sau sub prag, dacă există prag) sau OK. */
export function stockStatus(resource: { quantity: number; minimum_quantity: number }): StockStatus {
  if (resource.quantity <= 0) return 'out'
  if (resource.minimum_quantity > 0 && resource.quantity <= resource.minimum_quantity) return 'low'
  return 'ok'
}

export const stockStatusMeta: Record<
  StockStatus,
  { label: string; color: 'success' | 'warning' | 'error' }
> = {
  ok: { label: 'OK', color: 'success' },
  low: { label: 'Sub minim', color: 'warning' },
  out: { label: 'Epuizat', color: 'error' },
}

/** Ultimul preț de cumpărare față de prețul mediu: 1 mai scump, -1 mai ieftin, 0 egal sau necunoscut. */
export function lastPriceTrend(resource: {
  last_purchase_price?: number | null
  price_per_unit: number
}): 1 | -1 | 0 {
  const last = resource.last_purchase_price
  if (last == null || resource.price_per_unit <= 0) return 0
  const diff = Math.round((last - resource.price_per_unit) * 100)
  return diff > 0 ? 1 : diff < 0 ? -1 : 0
}

/** O linie de pe un document cu mai multe produse, așa cum e completată în formular. */
export type DocumentLineInput = {
  resourceId: number | null
  quantity: number | null
  price: number | null
}

export type DocumentLinePreview = {
  /** Totalul liniei din document (cantitate × preț). */
  total: number | null
  /** Stocul resursei după linie (liniile anterioare pe aceeași resursă se adună). */
  afterQuantity: number | null
  /** Achiziție: prețul mediu după linie. */
  newAverage: number | null
  /** Vânzare: costul la prețul mediu, marja și dacă depășește stocul. */
  cost: number | null
  margin: number | null
  insufficient: boolean
}

/**
 * Previzualizarea unui document cu mai multe produse, calculată ca în API: liniile se aplică în
 * ordine, iar o resursă care apare de mai multe ori pornește de la stocul și prețul mediu lăsate
 * de linia ei anterioară.
 */
export function previewDocumentLines(
  reason: 'purchase' | 'sale',
  lines: DocumentLineInput[],
  resources: Map<number, { quantity: number; price_per_unit: number }>
): DocumentLinePreview[] {
  const state = new Map<number, { quantity: number; average: number }>()
  return lines.map((line) => {
    const empty: DocumentLinePreview = {
      total: null,
      afterQuantity: null,
      newAverage: null,
      cost: null,
      margin: null,
      insufficient: false,
    }
    const resource = line.resourceId == null ? undefined : resources.get(line.resourceId)
    if (!resource || line.resourceId == null || line.quantity == null || line.quantity <= 0)
      return empty
    const current = state.get(line.resourceId) ?? {
      quantity: resource.quantity,
      average: resource.price_per_unit,
    }
    const total = line.price == null ? null : round(line.quantity * line.price, 2)
    if (reason === 'purchase') {
      const newAverage =
        line.price == null
          ? null
          : weightedAverage(current.quantity, current.average, line.quantity, line.price)
      const afterQuantity = round(current.quantity + line.quantity, 4)
      state.set(line.resourceId, {
        quantity: afterQuantity,
        average: newAverage ?? current.average,
      })
      return { ...empty, total, afterQuantity, newAverage }
    }
    const afterQuantity = round(current.quantity - line.quantity, 4)
    const cost = round(line.quantity * current.average, 2)
    state.set(line.resourceId, { quantity: afterQuantity, average: current.average })
    return {
      ...empty,
      total,
      afterQuantity,
      cost,
      margin: total == null ? null : round(total - cost, 2),
      insufficient: afterQuantity < 0,
    }
  })
}

/** Un număr scris cu virgulă sau punct zecimal. */
export function parseDecimal(value: string) {
  return Number(value.replace(',', '.'))
}

const percentFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 })
/** 14,8% */
export const formatPercent = (value: number) => `${percentFormat.format(value)}%`
