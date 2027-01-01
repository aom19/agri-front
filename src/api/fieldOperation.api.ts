import type { WorkHarvest } from './crops.api'
import { api } from './axios'
import type { GeoJSONPolygon } from './fields.api'
import type { OperationGroupValue, OperationTypeValue } from '../schemas/operation.schema'
import { listParams, type PageParams, type Paginated } from './pagination'

export const FIELD_OPERATION_STATUSES = ['planned', 'in_progress', 'completed', 'canceled'] as const

/**
 * Doar o lucrare neîncepută (planificată sau anulată) se poate șterge (T98): una pornită sau
 * finalizată are ore, consum din stoc și cost în rapoarte.
 */
export const isDeletableFieldOperation = (op: { status: string }) =>
  op.status === 'planned' || op.status === 'canceled'
export type FieldOperationStatus = (typeof FIELD_OPERATION_STATUSES)[number]

export type ConflictResource = 'operator' | 'machine' | 'implement'

/** Rolul unui echipaj de sprijin: duce recolta de pe teren sau aduce materialele pe teren. */
export const SUPPORT_CREW_ROLES = ['transport', 'supply'] as const
export type SupportCrewRole = (typeof SUPPORT_CREW_ROLES)[number]

/** Un echipaj de sprijin al lucrării, cu numele și starea resurselor lui. */
export type FieldOperationCrew = {
  id: number
  role: SupportCrewRole
  machine_id?: number | null
  machine_name?: string | null
  machine_status?: string | null
  implement_id?: number | null
  implement_name?: string | null
  implement_status?: string | null
  operator_id?: number | null
  operator_name?: string | null
  /** Orele utilajului corectate la finalizare; lipsă = orele lucrării. */
  machine_hours?: number | null
}

/** Echipajul de sprijin trimis la salvare; cu id-ul unui echipaj existent își păstrează orele. */
export type SupportCrewPayload = {
  id?: number
  role: SupportCrewRole
  machine_id?: number | null
  implement_id?: number | null
  operator_id?: number | null
}

/** Altă lucrare planificată sau în lucru care ține ocupată, în același interval, o resursă a lucrării. */
export type FieldOperationConflict = {
  operation_id: number
  field_name: string
  operation_type_name: string
  status: FieldOperationStatus
  /** La cealaltă lucrare se lucrează acum; doar atunci blochează pornirea (T60). */
  working?: boolean
  start_at: string
  end_at: string
  resources: ConflictResource[]
  /** Resursele comune, cu nume: operatorul Ion Pop, mașina JD 6R. */
  shared?: { kind: ConflictResource; name: string }[]
}

/** Resursele tuturor echipajelor, ca liste separate prin virgulă („4,7”). */
export type FieldOperationConflictParams = {
  exclude_id?: number
  operator_id?: string
  machine_id?: string
  implement_id?: string
  planned_start_at: string
  planned_end_at?: string
}

/** Avertisment despre o lucrare față de cultura de pe teren; nu blochează salvarea (T151). */
export type WorkCheck = { code: string; message: string }

export type WorkCheckParams = {
  field_id: string
  field_crop_id?: number
  operation_template_id?: number
  operation_type?: string
  area_ha?: number
  planned_start_at: string
  exclude_id?: number
}

/** O zi de lucru pe o lucrare (T60). */
export type WorkSession = {
  id: number
  field_operation_id: number
  started_at: string
  ended_at?: string | null
  hours: number
  progress_percent?: number | null
  auto_closed: boolean
  needs_review: boolean
  started_by_name?: string | null
  ended_by_name?: string | null
}

export type FieldOperation = {
  id: number
  field_id: string
  field_name: string
  field_geometry?: GeoJSONPolygon | null
  // tipul efectiv: al template-ului, sau tipul propriu când operațiunea nu are template
  operation_type: OperationTypeValue
  operation_type_name: string
  operation_template_id?: number | null
  operation_template_name?: string | null
  machine_id?: number | null
  machine_name?: string | null
  machine_status?: string | null
  implement_id?: number | null
  implement_name?: string | null
  implement_status?: string | null
  operator_id?: number | null
  operator_name?: string | null
  /** Echipajele de sprijin (transport, aprovizionare); machine_*, implement_*, operator_* sunt ale echipajului principal. */
  support_crews?: FieldOperationCrew[]
  planned_start_at?: string | null
  planned_end_at?: string | null
  area_planned_ha?: number | null
  notes: string
  status: FieldOperationStatus
  field_crop_id?: number | null
  crop_name?: string | null
  season_name?: string | null
  actual_start_at?: string | null
  actual_end_at?: string | null
  actual_duration_minutes?: number | null
  area_completed_ha?: number | null
  /**
   * Combustibilul lucrării (T62): din alimentările utilajelor ei, împărțite pe orele lucrate până
   * la alimentarea următoare; la lucrările vechi, cel scăzut la finalizare.
   */
  fuel_used_l?: number | null
  /** Partea din ultima alimentare a unui utilaj, provizorie până la următoarea. */
  fuel_provisional_l?: number | null
  /** Consumul pe hectarul realizat și norma template-ului. */
  fuel_l_per_ha?: number | null
  fuel_norm_l_per_ha?: number | null
  /** Litrii alimentați azi utilajului principal; null fără utilaj, 0 = fără alimentare azi. */
  refueled_today_l?: number | null
  machine_hours?: number | null
  completion_notes: string
  /** Zile de lucru (T60): cât e gata din lucrare, din „Opresc pentru azi”; 100 la finalizare. */
  progress_percent?: number
  /** Programul operatorului principal, în ore pe zi (al lui sau al fermei). */
  work_hours_per_day?: number
  /** Timpul estimat din planificare, fără nopți; null fără start și sfârșit planificat. */
  planned_work_hours?: number | null
  planned_work_days?: number | null
  /** Planificarea cere mai multe zile de lucru: seara, butonul implicit e „Opresc pentru azi”. */
  multi_day?: boolean
  /** Orele lucrate, din zilele de lucru (cea deschisă, până acum). */
  worked_hours?: number
  /** Începutul zilei de lucru în curs; null = nimeni nu lucrează acum. */
  open_session_started_at?: string | null
  /** Zile închise singure la sfârșitul programului, cu orele de verificat. */
  sessions_to_review?: number
  /** Cu câte ore lucrate depășește timpul estimat; 0 = nedepășită. */
  overdue_hours?: number
  /** Suprapuneri cu alte lucrări pe operator, mașină sau echipament (doar avertisment). */
  conflicts?: FieldOperationConflict[]
  created_at: string
  updated_at: string
}

export type FieldOperationResourceUsage = {
  resource_id: number
  quantity: number
}

export type FieldOperationCompletionPayload = {
  actual_end_at?: string | null
  notes?: string
  /**
   * Corectează consumul calculat din normele șablonului; doar cu drept de scriere pe stocuri.
   * Fără câmpurile astea, serverul scade după normă × suprafața planificată (T63).
   */
  resources?: FieldOperationResourceUsage[]
  consume_from_template?: boolean
  /** Orele utilajelor din echipajele de sprijin, când diferă de ale lucrării. */
  crew_hours?: { crew_id: number; machine_hours: number }[]
  /** La semănat, altă sămânță decât cea din normă, în aceeași cantitate; doar cu drept pe stocuri. */
  seed_resource_id?: number
  /** Hibridul sămânței îl înlocuiește pe cel ales pe cultură; doar cu drept pe culturi. */
  replace_variety?: boolean
  /** La recoltat, producția lucrării, în unitatea culturii; doar cu drept pe culturi (T152). */
  harvest_quantity?: number
  harvest_to_stock?: boolean
}

export type ConsumptionEstimateItem = {
  resource_id: number
  resource_name: string
  category: string
  unit: string
  quantity_per_unit: number
  quantity: number
}

/** Consumul estimat la finalizare, calculat de server (normă × suprafață), fără combustibil (T62). */
export type ConsumptionEstimate = {
  area_ha: number
  items: ConsumptionEstimateItem[]
  /** Doar la semănatul pe un teren cu cultură (T150). */
  seeding?: SeedingInfo
  /** Doar la lucrările care aduc recolta (T152). */
  harvest?: WorkHarvest
}

/** O sămânță care se poate semăna pe cultura lucrării; fără `variety_id` nu e legată de un hibrid. */
export type SeedOption = {
  resource_id: number
  name: string
  unit: string
  stock: number
  variety_id: number | null
  variety_name: string
}

/** Cultura lucrării de semănat și semințele ei: sămânța scăzută din stoc dă hibridul culturii. */
export type SeedingInfo = {
  field_crop_id: number
  crop_name: string
  variety_id: number | null
  variety_name: string
  planted_at: string | null
  /** Sămânța din norma template-ului; null dacă norma are niciuna sau mai multe. */
  seed_resource_id: number | null
  seeds: SeedOption[]
  template_variety_id: number | null
  template_variety_name: string
}

export type FieldOperationCompletionResult = {
  operation: FieldOperation
  movements: Array<{
    id: number
    resource_id: number
    resource_name?: string
    quantity_delta: number
    resulting_quantity: number
    total_cost?: number | null
  }>
}

export type FieldOperationPayload = {
  field_id: string
  // cu template, tipul vine din el; dacă e trimis, trebuie să fie același
  operation_type?: OperationTypeValue | null
  operation_template_id?: number | null
  machine_id?: number | null
  implement_id?: number | null
  operator_id?: number | null
  /** Lipsă: echipajele de sprijin rămân neschimbate; [] le șterge. */
  support_crews?: SupportCrewPayload[]
  planned_start_at?: string | null
  planned_end_at?: string | null
  area_planned_ha?: number | null
  notes?: string
  status?: FieldOperationStatus
  field_crop_id?: number | null
}

/** Mai multe lucrări create deodată, de ex. dintr-un pachet (T58): toate sau niciuna. */
export type FieldOperationBatchPayload = {
  operations: FieldOperationPayload[]
  package_id?: number
}

export type FieldOperationBatchResult = { created: number; operations: FieldOperation[] }

export type FieldOperationSort =
  | 'planned_asc'
  | 'planned_desc'
  | 'area_asc'
  | 'area_desc'
  | 'field_asc'
  | 'field_desc'

/** Numărul lucrărilor pe status, pentru aceleași filtre ca lista (fără status). */
export type FieldOperationStatusCounts = Record<FieldOperationStatus | 'total', number>

export type FieldOperationSchedulePayload = {
  planned_start_at: string
  planned_end_at?: string | null
}

export type FieldOperationsFilter = {
  /** Un status sau o listă separată prin virgulă (planned,in_progress). */
  status?: FieldOperationStatus | string
  field_id?: string
  operation_type?: OperationTypeValue
  /** Toate lucrările unei grupe. */
  operation_group?: OperationGroupValue
  machine_id?: number
  operator_id?: number
  /** Începutul planificat în [planned_from, planned_to), ISO 8601. */
  planned_from?: string
  planned_to?: string
  /** Intervalul planificat atinge [active_from, active_to): săptămâna din calendar (T78). */
  active_from?: string
  active_to?: string
  /** Ordonarea; implicit cele mai recente primele. */
  sort?: FieldOperationSort
}

export type FieldOperationsPageFilter = FieldOperationsFilter & {
  /** Căutare text: teren, template, mașină, echipament, operator, cultură, note. */
  q?: string
}

export const fieldOperationsApi = {
  /** O pagină de lucrări; `status` poate fi o listă separată prin virgulă (planned,in_progress). */
  getPage: (params: FieldOperationsPageFilter & PageParams) =>
    api
      .get<Paginated<FieldOperation>>('/field-operations', { params: listParams(params) })
      .then((r) => r.data),
  getStatusCounts: (params: Omit<FieldOperationsPageFilter, 'status' | 'sort'>) =>
    api
      .get<FieldOperationStatusCounts>('/field-operations/status-counts', {
        params: listParams(params),
      })
      .then((r) => r.data),
  getAll: (filter?: FieldOperationsFilter) =>
    api.get<FieldOperation[]>('/field-operations', { params: filter }).then((r) => r.data),

  getById: (id: number) => api.get<FieldOperation>(`/field-operations/${id}`).then((r) => r.data),

  getConflicts: (params: FieldOperationConflictParams) =>
    api
      .get<FieldOperationConflict[]>('/field-operations/conflicts', { params })
      .then((r) => r.data),

  getChecks: (params: WorkCheckParams) =>
    api.get<WorkCheck[]>('/field-operations/checks', { params }).then((r) => r.data),

  /** Avertismentele unei lucrări salvate, ca și cum ar porni acum. */
  getStartChecks: (id: number) =>
    api
      .get<WorkCheck[]>(`/field-operations/${id}/checks`, { params: { starting: true } })
      .then((r) => r.data),

  create: (payload: FieldOperationPayload) =>
    api.post<FieldOperation>('/field-operations', payload).then((r) => r.data),

  /** La o lucrare greșită, răspunsul 4xx are `index`: poziția ei în listă. */
  createBatch: (payload: FieldOperationBatchPayload) =>
    api.post<FieldOperationBatchResult>('/field-operations/batch', payload).then((r) => r.data),

  update: (id: number, payload: FieldOperationPayload) =>
    api.patch<FieldOperation>(`/field-operations/${id}`, payload).then((r) => r.data),

  /** Mută o lucrare planificată pe alt interval, fără să atingă restul (calendarul, T78). */
  reschedule: (id: number, payload: FieldOperationSchedulePayload) =>
    api.patch<FieldOperation>(`/field-operations/${id}/schedule`, payload).then((r) => r.data),

  getConsumptionEstimate: (id: number, areaHa?: number | null) =>
    api
      .get<ConsumptionEstimate>(`/field-operations/${id}/consumption-estimate`, {
        params: areaHa != null ? { area_ha: areaHa } : undefined,
      })
      .then((r) => r.data),

  complete: (id: number, payload: FieldOperationCompletionPayload) =>
    api
      .patch<FieldOperationCompletionResult>(`/field-operations/${id}/complete`, payload)
      .then((r) => r.data),
  /** Cu `startedAt`: ora reală a apăsării, pentru o pornire trimisă după ce a revenit semnalul (T71). */
  start: (id: number, startedAt?: string) =>
    api
      .patch<FieldOperation>(
        `/field-operations/${id}/start`,
        startedAt ? { started_at: startedAt } : undefined
      )
      .then((r) => r.data),

  /** „Opresc pentru azi”: închide ziua de lucru cu cât e gata (0–99%); `endedAt` ca la start. */
  stop: (id: number, progressPercent: number, endedAt?: string) =>
    api
      .post<FieldOperation>(`/field-operations/${id}/stop`, {
        progress_percent: progressPercent,
        ...(endedAt ? { ended_at: endedAt } : {}),
      })
      .then((r) => r.data),

  sessions: (id: number) =>
    api.get<WorkSession[]>(`/field-operations/${id}/sessions`).then((r) => r.data),

  /** Zi de lucru trecută, introdusă de manager (T72); progresul e opțional (0–99%). */
  addSession: (
    id: number,
    payload: { started_at: string; ended_at: string; progress_percent?: number | null }
  ) => api.post<WorkSession>(`/field-operations/${id}/sessions`, payload).then((r) => r.data),

  reviewSession: (
    id: number,
    sessionId: number,
    payload: { started_at: string; ended_at: string }
  ) =>
    api
      .patch<WorkSession>(`/field-operations/${id}/sessions/${sessionId}`, payload)
      .then((r) => r.data),

  delete: (id: number) => api.delete(`/field-operations/${id}`).then((r) => r.data),
}
