/** Formatare și parsare numerică pentru paginile de culturi. */
export function formatNumber(value: number | null | undefined, digits = 2) {
  if (value == null) return '-'
  return new Intl.NumberFormat('ro-RO', { maximumFractionDigits: digits }).format(value)
}

export function toOptionalNumber(value: string): number | null {
  if (value.trim() === '') return null
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

/** „Rapiță · numele hibridului”, sau doar cultura când nu s-a ales niciun hibrid. */
export function cropWithVariety(item: { crop_name: string; variety_name?: string | null }) {
  return item.variety_name ? `${item.crop_name} · ${item.variety_name}` : item.crop_name
}

export const VARIETY_KIND_LABEL = { hybrid: 'Hibrid', variety: 'Soi' } as const
