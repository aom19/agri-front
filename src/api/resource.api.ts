import { api } from './axios'
import { type PageParams, type Paginated } from './pagination'

export type ResourceCategory =
  | 'fuel'
  | 'fertilizer'
  | 'seed'
  | 'pesticide'
  | 'water'
  | 'harvest'
  | 'other'

// Resursa are stocul ei: cantitatea și prețul mediu se modifică doar prin mișcări de stoc.
export type Resource = {
  id: number
  name: string
  category: ResourceCategory
  /** Unitatea stocului: L, kg, t, m3, buc (resursele de recoltă iau unitatea culturii). */
  unit: string
  /** Prețul mediu ponderat (lei / unitate), calculat din achiziții. */
  price_per_unit: number
  quantity: number
  minimum_quantity: number
  notes: string | null
  /** Hibridul de care e legată sămânța (doar la categoria seed). */
  crop_variety_id?: number | null
  crop_variety_name?: string | null
  crop_variety_crop?: string | null
  /** Zilele de pauză între tratament și recoltat (doar la pesticide); lipsă = netrecut (T154). */
  pre_harvest_days?: number | null
  /** Valoarea stocului la prețul mediu. */
  stock_value: number
  /** Ultimul preț de cumpărare (fără achizițiile anulate); lipsește fără achiziții. */
  last_purchase_price?: number | null
  /** Cantitatea dată la lucrări aflate în curs. */
  in_progress_quantity: number
  /** După prima mișcare de stoc, unitatea și categoria nu se mai schimbă. */
  has_movements: boolean
  created_at: string
  updated_at: string
}

// Cantitatea și prețul lipsesc: stocul vine din mișcări, iar prețul mediu din achiziții.
export type ResourcePayload = {
  name: string
  category: ResourceCategory
  unit: string
  minimum_quantity: number
  notes: string | null
  crop_variety_id?: number | null
  pre_harvest_days?: number | null
}

/** Filtrul de listare aplicat în API (SQL): categoria resursei și text în nume/categorie/unitate. */
export type ResourceListFilter = {
  category?: string
  q?: string
  /** Doar resursele la sau sub pragul minim, cele mai golite primele. */
  below_minimum?: boolean
}

/** Cifrele de sus ale paginii Stocuri. */
export type StockSummary = {
  total_value: number
  below_minimum_count: number
  in_progress_value: number
  month_purchases: number
}

export type CategoryCounts = {
  total: number
  by_category: { category: string; count: number }[]
}

function filterParams(filter: ResourceListFilter = {}) {
  return Object.fromEntries(
    Object.entries(filter).filter(
      ([, value]) => value !== undefined && value !== '' && value !== false
    )
  )
}

/** Cât cer dintr-o resursă toate lucrările nefinalizate, față de stocul de acum (T153). */
export type PlannedNeed = {
  resource_id: number
  resource_name: string
  category: string
  unit: string
  stock: number
  needed: number
  /** Cât trebuie cumpărat; 0 dacă stocul ajunge. */
  missing: number
  works: number
  /** Începutul primei lucrări pentru care stocul nu mai ajunge. */
  short_from: string | null
}

export type PlannedNeedWork = {
  operation_id: number
  name: string
  field_name: string
  status: 'planned' | 'in_progress'
  planned_start_at: string | null
  quantity: number
  covered: boolean
}

export const resourceApi = {
  /** O pagină de resurse, filtrată în API după categorie și text. */
  getResourcesPage: (params: ResourceListFilter & PageParams) =>
    api
      .get<Paginated<Resource>>('/resources', { params: filterParams(params) })
      .then((r) => r.data),
  getAllResources: (filter: ResourceListFilter = {}) =>
    api.get<Resource[]>('/resources', { params: filterParams(filter) }).then((r) => r.data),
  getResourceCategoryCounts: () =>
    api.get<CategoryCounts>('/resources/category-counts').then((r) => r.data),

  getStockSummary: () => api.get<StockSummary>('/resources/summary').then((r) => r.data),

  getPlannedNeeds: (excludeOperationId?: number | null) =>
    api
      .get<PlannedNeed[]>('/resources/planned-needs', {
        params: excludeOperationId ? { exclude_operation_id: excludeOperationId } : undefined,
      })
      .then((r) => r.data),

  getPlannedNeedWorks: (resourceId: number) =>
    api.get<PlannedNeedWork[]>(`/resources/${resourceId}/planned-works`).then((r) => r.data),

  getResourceById: (id: string) => api.get<Resource>(`/resources/${id}`).then((r) => r.data),

  createResource: (payload: ResourcePayload) =>
    api.post<Resource>('/resources', payload).then((r) => r.data),

  updateResource: (id: string, payload: ResourcePayload) =>
    api.patch<Resource>(`/resources/${id}`, payload).then((r) => r.data),

  deleteResource: (id: string) => api.delete(`/resources/${id}`).then((r) => r.data),
}
