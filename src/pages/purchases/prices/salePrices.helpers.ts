import type { SalePriceResource } from '../../../api/sales.api'
import { formatDecimal } from '../../reports/reportUtils'

export type Currency = 'lei' | 'eur'

export const MONTH_LABELS = [
  'ian',
  'feb',
  'mar',
  'apr',
  'mai',
  'iun',
  'iul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
]

/** Valoarea lunii pentru fiecare lună din an (piața sau ferma); null în lunile fără date. */
export function monthlyValues(
  resource: SalePriceResource,
  year: number,
  source: 'market' | 'farm',
  currency: Currency
) {
  const values: (number | null)[] = Array(12).fill(null)
  for (const month of resource.months) {
    if (month.year !== year) continue
    values[month.month - 1] =
      source === 'market'
        ? currency === 'eur'
          ? month.market_eur
          : month.market_lei
        : currency === 'eur'
          ? month.farm_eur
          : month.farm_lei
  }
  return values
}

/** 3.250 lei sau 165,4 € */
export function formatMoney(value: number | null | undefined, currency: Currency) {
  if (value == null) return '–'
  if (currency === 'lei') return `${formatDecimal(value, 0)} lei`
  return `${formatDecimal(value, Math.abs(value) >= 1000 ? 0 : 1)} €`
}

/** Ultimul preț cunoscut: al pieței, altfel ultima vânzare a fermei. */
export function latestPrice(resource: SalePriceResource, currency: Currency) {
  if (resource.market_product) {
    const market = currency === 'eur' ? resource.last_market_eur : resource.last_market_lei
    if (market != null) return market
  }
  return currency === 'eur' ? resource.last_farm_eur : resource.last_farm_lei
}
