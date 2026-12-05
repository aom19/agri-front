import type { FieldOperation } from '../../api/fieldOperation.api'

const liters = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 })
const perHa = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 })

/**
 * Combustibilul lucrării (T62), din alimentări: „230 l (80 l provizoriu)”. Partea provizorie vine
 * din ultima alimentare a utilajului și se lămurește la alimentarea următoare.
 */
export function fuelUsedLabel(operation: FieldOperation) {
  if (operation.fuel_used_l == null) return '-'
  const total = `${liters.format(operation.fuel_used_l)} l`
  const provisional = operation.fuel_provisional_l ?? 0
  return provisional >= 0.05 ? `${total} (${liters.format(provisional)} l provizoriu)` : total
}

/** Consumul pe hectar față de norma template-ului: „11,5 l/ha · normă 10 l/ha (+15%)”; null fără consum. */
export function fuelPerHaLabel(operation: FieldOperation) {
  if (operation.fuel_l_per_ha == null) return null
  const actual = `${perHa.format(operation.fuel_l_per_ha)} l/ha`
  const norm = operation.fuel_norm_l_per_ha
  if (norm == null || norm <= 0) return actual
  const deviation = Math.round(((operation.fuel_l_per_ha - norm) / norm) * 100)
  const sign = deviation > 0 ? '+' : ''
  return `${actual} · normă ${perHa.format(norm)} l/ha (${sign}${deviation}%)`
}
