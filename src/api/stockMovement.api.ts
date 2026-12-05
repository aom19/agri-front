import { api } from './axios'
import { listParams, type PageParams, type Paginated } from './pagination'

export type StockMovementType = 'in' | 'out' | 'adjustment'

/** De ce s-a mișcat stocul. Returul (T63) și alimentarea (T62) nu se înregistrează încă manual. */
export type StockMovementReason =
  | 'purchase'
  | 'sale'
  | 'consumption'
  | 'return'
  | 'refuel'
  | 'harvest'
  | 'inventory'

/** Motivele care se pot înregistra din formular. */
export type ManualStockMovementReason = Extract<
  StockMovementReason,
  'purchase' | 'sale' | 'consumption' | 'harvest' | 'inventory'
>

export type StockMovement = {
  id: number
  resource_id: number
  resource_name: string
  category: string
  unit: string
  field_operation_id?: number | null
  field_operation_label?: string | null
  field_crop_id?: number | null
  movement_type: StockMovementType
  reason: StockMovementReason
  reason_label: string
  /** Data din document (YYYY-MM-DD). */
  operation_date: string
  quantity_delta: number
  resulting_quantity: number
  /** Costul în stoc: la achiziție prețul de cumpărare, la ieșiri prețul mediu din acel moment. */
  unit_cost?: number | null
  total_cost?: number | null
  /** Prețul mediu după mișcare (lipsește la mișcările de dinainte de prețul mediu). */
  resulting_average_price?: number | null
  counterparty: string
  document_number: string
  /** Prețul din document: de cumpărare (achiziție) sau de vânzare (vânzare). */
  document_unit_price?: number | null
  document_total?: number | null
  /** Mișcarea anulată de aceasta / anularea acesteia. */
  reversal_of_id?: number | null
  reversed_by_id?: number | null
  notes: string
  actor_id?: number | null
  actor_name?: string | null
  created_at: string
}

export type StockMovementFilter = {
  resource_id?: number
  field_operation_id?: number
  /** Motive separate prin virgulă. */
  reason?: string
  /** Data operațiunii, YYYY-MM-DD. */
  from?: string
  to?: string
  limit?: number
}

export type StockMovementPayload = {
  resource_id: number
  reason: ManualStockMovementReason
  /** Cantitatea mutată; la inventar, nivelul numărat. */
  quantity: number
  /** Prețul din document; obligatoriu la achiziție și vânzare. */
  unit_price?: number | null
  operation_date?: string
  counterparty?: string
  document_number?: string
  field_operation_id?: number | null
  /** Leagă o recoltă de cultura pe teren care a produs-o (ex. paie după grâu). */
  field_crop_id?: number | null
  notes?: string
}

export const stockMovementsApi = {
  /** O pagină de mișcări, cele mai noi primele. */
  listPage: (params: StockMovementFilter & PageParams) =>
    api
      .get<Paginated<StockMovement>>('/stock-movements', { params: listParams(params) })
      .then((r) => r.data),
  list: (filter: StockMovementFilter = {}) =>
    api
      .get<StockMovement[]>('/stock-movements', {
        params: Object.fromEntries(
          Object.entries(filter).filter(([, value]) => value !== undefined && value !== '')
        ),
      })
      .then((r) => r.data),
  create: (payload: StockMovementPayload) =>
    api.post<StockMovement>('/stock-movements', payload).then((r) => r.data),
  /** Anulează o achiziție sau o vânzare printr-o mișcare inversă. */
  reverse: (id: number, notes = '') =>
    api.post<StockMovement>(`/stock-movements/${id}/reverse`, { notes }).then((r) => r.data),
}
