import { api } from './axios'
import { listParams, type PageParams, type Paginated } from './pagination'

/**
 * Operatorul este un utilizator cu rolul `operator`: `id` este id-ul contului. `email` e gol când
 * contul nu are încă un e-mail real (și deci nu se poate autentifica).
 */
export type Operator = {
  id: number
  first_name: string
  last_name: string
  name: string
  phone: string
  email: string
  notes: string
  status: string
  /** Programul în ore pe zi (T60); lipsă = programul fermei. */
  work_hours_per_day?: number | null
  /** Tariful pe oră, în lei, pentru manoperă (T77). */
  hourly_rate?: number | null
}

export type OperatorPayload = Pick<
  Operator,
  'first_name' | 'last_name' | 'phone' | 'email' | 'notes' | 'work_hours_per_day' | 'hourly_rate'
>

export const operatorApi = {
  /** O pagină de operatori; căutarea `q` e în nume, telefon, e-mail. */
  getOperatorsPage: (params: PageParams & { q?: string }) =>
    api.get<Paginated<Operator>>('/operators', { params: listParams(params) }).then((r) => r.data),
  getAllOperators: () => api.get<Operator[]>('/operators').then((r) => r.data),

  getOperatorById: (id: string) => api.get<Operator>(`/operators/${id}`).then((r) => r.data),

  createOperator: (payload: OperatorPayload) =>
    api.post<Operator>('/operators', payload).then((r) => r.data),

  updateOperator: (id: string, payload: OperatorPayload) =>
    api.patch<Operator>(`/operators/${id}`, payload).then((r) => r.data),

  deleteOperator: (id: string) => api.delete(`/operators/${id}`).then((r) => r.data),

  disableOperator: (id: string) =>
    api.patch<Operator>(`/operators/${id}/disable`).then((r) => r.data),

  enableOperator: (id: string) =>
    api.patch<Operator>(`/operators/${id}/enable`).then((r) => r.data),
}
