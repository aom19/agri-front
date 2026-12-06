import { api } from './axios'
import { listParams, type PageParams, type Paginated } from './pagination'

/** O alimentare a unui utilaj din stocul fermei (T59); scade stocul imediat, la prețul mediu. */
export type Refuel = {
  id: number
  machine_id: number
  machine_name: string
  machine_code: string
  resource_id: number
  resource_name: string
  unit: string
  liters: number
  refueled_at: string
  hour_meter?: number
  notes: string
  unit_cost?: number
  total_cost?: number
  stock_movement_id: number
  cancel_movement_id?: number
  cancelled_at?: string
  cancelled_by_name?: string
  created_by_name?: string
  created_at: string
  /** T62: ultima alimentare a utilajului; litrii ei sunt pe lucrări doar provizoriu. */
  provisional?: boolean
  /** T62: utilajul n-a lucrat până la alimentarea următoare; litrii nu sunt pe nicio lucrare. */
  unallocated?: boolean
}

export type RefuelSummary = {
  count: number
  liters: number
  total_cost: number
  machines: number
}

export type RefuelPage = Paginated<Refuel> & { summary: RefuelSummary }

export type RefuelFilter = {
  machine_id?: number
  resource_id?: number
  /** YYYY-MM-DD */
  from?: string
  /** YYYY-MM-DD, inclusiv */
  to?: string
  include_cancelled?: boolean
}

export type CreateRefuelPayload = {
  machine_id: number
  resource_id: number
  liters: number
  /** ISO; lipsă = acum */
  refueled_at?: string
  hour_meter?: number | null
  notes?: string
}

export const refuelsApi = {
  list: (params: RefuelFilter & PageParams) =>
    api.get<RefuelPage>('/refuels', { params: listParams(params) }).then((r) => r.data),
  create: (payload: CreateRefuelPayload) =>
    api.post<Refuel>('/refuels', payload).then((r) => r.data),
  /** Momentul corect și orele de pe bord (T72); litrii lucrărilor se recalculează. */
  correct: (id: number, payload: { refueled_at: string; hour_meter: number | null }) =>
    api.patch<Refuel>(`/refuels/${id}`, payload).then((r) => r.data),
  cancel: (id: number) => api.post<Refuel>(`/refuels/${id}/cancel`).then((r) => r.data),
}
