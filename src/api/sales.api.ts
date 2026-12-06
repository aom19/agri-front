import { api } from './axios'

/**
 * O lună din graficul prețurilor (T82): media pieței și prețul mediu obținut de fermă (ponderat
 * cu cantitatea), în euro și în lei; null când nu există date.
 */
export type SalePriceMonth = {
  year: number
  month: number
  market_eur: number | null
  market_lei: number | null
  farm_eur: number | null
  farm_lei: number | null
  farm_quantity: number
}

/** Un rând din lista de vânzare: o cultură din catalog sau o resursă vândută fără cultură. */
export type SalePriceResource = {
  /** „crop-3” sau „resource-12” */
  key: string
  /** numele culturii sau, fără cultură, al resursei */
  name: string
  crop_id: number | null
  /** lipsește când cultura nu are încă o resursă de recoltă (doar prețul pieței) */
  resource_id: number | null
  resource_name: string | null
  unit: string
  stock_quantity: number
  /** prețul mediu din stoc, în lei pe unitate */
  average_cost: number
  /** lipsește când produsul nu are un preț public de piață (ex. lucernă, paie) */
  market_product: string | null
  market_label: string | null
  last_market_eur: number | null
  last_market_lei: number | null
  /** ultima zi a săptămânii de piață */
  last_market_week: string | null
  last_farm_lei: number | null
  last_farm_eur: number | null
  last_farm_sale_date: string | null
  months: SalePriceMonth[]
}

export type ExchangeRate = { date: string; eur_mdl: number }

export type SalePriceHistory = {
  /** anul trecut și anul curent */
  years: number[]
  resources: SalePriceResource[]
  latest_rate: ExchangeRate | null
  market_source: string
  market_updated_at: string | null
}

export const salesApi = {
  getPriceHistory: () =>
    api.get<SalePriceHistory>('/sales/price-history').then((response) => response.data),
}
