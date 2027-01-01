import type { FieldCropWork } from '../../../api/crops.api'
import { formatIsoDay } from '../../../utils/dateFormat'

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

/**
 * Recoltarea și închiderea nu pot fi înaintea semănatului (T143). Primește zilele ca YYYY-MM-DD, cu
 * numele datei la genitiv; întoarce mesajul pentru prima greșită sau null.
 */
export function datesBeforePlanting(
  plantedAt: string | null | undefined,
  dates: Record<string, string | null | undefined>
): string | null {
  if (!plantedAt) return null
  const wrong = Object.entries(dates).find(([, value]) => value && value < plantedAt)
  if (!wrong) return null
  return `Data ${wrong[0]} (${formatIsoDay(wrong[1])}) este înaintea semănatului (${formatIsoDay(plantedAt)}).`
}

/** Template-ul lucrării se potrivește culturii și hibridului; aceeași regulă ca în API (T151). */
export function workFitsCrop(work: FieldCropWork, cropId: number, varietyId: number | null) {
  if (work.template_crop_id != null && work.template_crop_id !== cropId) return false
  return (
    work.template_variety_id == null || varietyId == null || work.template_variety_id === varietyId
  )
}
