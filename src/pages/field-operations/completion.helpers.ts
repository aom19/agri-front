/** Numărul introdus de utilizator (acceptă virgulă zecimală), sau null dacă e gol ori invalid. */
export function toNumber(value: string): number | null {
  if (value.trim() === '') return null
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

export function formatQuantity(value: number) {
  return new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 3 }).format(value)
}
