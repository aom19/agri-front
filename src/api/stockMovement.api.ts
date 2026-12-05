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
  /** Operatorul și utilajul lucrării de la care vine mișcarea. */
  operator_id?: number | null
  operator_name?: string | null
  machine_id?: number | null
  machine_name?: string | null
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
  /** Prețul mediu dinaintea mișcării (pentru „7,20 → 7,40” la achiziții). */
  previous_average_price?: number | null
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
  /** Resurse, id-uri separate prin virgulă. */
  resource_ids?: string
  field_operation_id?: number
  /** Motive separate prin virgulă. */
  reason?: string
  category?: string
  /** Operatorul / utilajul lucrării de la care vine mișcarea. */
  operator_id?: number
  machine_id?: number
  /** Furnizorul sau clientul, exact. */
  counterparty?: string
  /** Cine a înregistrat mișcarea. */
  actor_id?: number
  /** Data operațiunii, YYYY-MM-DD (to inclusiv). */
  from?: string
  to?: string
  limit?: number
}

/**
 * Totalurile mișcărilor care trec de filtre. Valorile sunt costul în stoc (intrări / ieșiri);
 * `document_total` e suma din documente (anulările scad). Cantitățile au sens doar când
 * `units` are o singură unitate.
 */
export type StockMovementSummary = {
  count: number
  units: string[]
  in_quantity: number
  out_quantity: number
  in_value: number
  out_value: number
  document_total: number
  document_count: number
  top_counterparty: string
  top_counterparty_total: number
}

export type NamedOption = { id: number; name: string }

/** Partenerii și autorii folosiți deja, pentru filtre. */
export type StockMovementFilterOptions = {
  counterparties: string[]
  actors: NamedOption[]
}

/** Starea stocului după o mișcare, pentru graficele resursei. */
export type StockHistoryPoint = {
  at: string
  operation_date: string
  reason: StockMovementReason
  quantity_delta: number
  quantity: number
  average_price?: number | null
  /** Prețul de cumpărare, doar la achiziții. */
  purchase_price?: number | null
}

export type StockHistory = {
  /** Starea de la începutul perioadei; lipsește dacă nu exista nicio mișcare înainte. */
  opening?: StockHistoryPoint | null
  points: StockHistoryPoint[]
  truncated: boolean
}

/** Un document cu mai multe produse (factură de achiziție sau de vânzare). */
export type StockBatchPayload = {
  reason: 'purchase' | 'sale'
  operation_date?: string
  counterparty: string
  document_number: string
  notes?: string
  lines: { resource_id: number; quantity: number; unit_price: number; notes?: string }[]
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
  summary: (filter: StockMovementFilter) =>
    api
      .get<StockMovementSummary>('/stock-movements/summary', { params: listParams(filter) })
      .then((r) => r.data),
  filterOptions: (reason?: string) =>
    api
      .get<StockMovementFilterOptions>('/stock-movements/filter-options', {
        params: listParams({ reason }),
      })
      .then((r) => r.data),
  history: (resourceId: number, from?: string, to?: string) =>
    api
      .get<StockHistory>(`/resources/${resourceId}/history`, { params: listParams({ from, to }) })
      .then((r) => r.data),
  createBatch: (payload: StockBatchPayload) =>
    api
      .post<{ items: StockMovement[] }>('/stock-movements/batch', payload)
      .then((r) => r.data.items),
  /** Anulează o achiziție sau o vânzare printr-o mișcare inversă. */
  reverse: (id: number, notes = '') =>
    api.post<StockMovement>(`/stock-movements/${id}/reverse`, { notes }).then((r) => r.data),
}
