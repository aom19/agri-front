import type { StockHistory } from '../api/stockMovement.api'

/** Punctele graficelor: starea de la început, fiecare mișcare și starea de azi (sfârșitul perioadei). */
export function historySeries(history: StockHistory, from: string, to: string, today: string) {
  const sorted = [...history.points].sort((a, b) =>
    a.operation_date === b.operation_date
      ? a.at.localeCompare(b.at)
      : a.operation_date.localeCompare(b.operation_date)
  )
  const rows: { day: string; quantity: number; average: number | null; purchase: number | null }[] =
    []
  if (history.opening) {
    rows.push({
      day: from || history.opening.operation_date,
      quantity: history.opening.quantity,
      average: history.opening.average_price ?? null,
      purchase: null,
    })
  }
  for (const point of sorted) {
    rows.push({
      day: point.operation_date,
      quantity: point.quantity,
      average: point.average_price ?? null,
      purchase: point.purchase_price ?? null,
    })
  }
  const last = rows[rows.length - 1]
  const end = to && to < today ? to : today
  if (last && last.day < end) rows.push({ ...last, day: end, purchase: null })
  return rows
}
