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

// Resursa are stocul ei: cantitatea se modifică doar prin mișcări de stoc.
export type Resource = {
  id: number
  name: string
  category: ResourceCategory
  /** Unitatea stocului: L, kg, t, m3, buc (resursele de recoltă iau unitatea culturii). */
  unit: string
  price_per_unit: number
  quantity: number
  minimum_quantity: number
  notes: string | null
  created_at: string
  updated_at: string
}

// La editare cantitatea lipsește: corecțiile se fac prin mișcări de stoc.
export type ResourcePayload = {
  name: string
  category: ResourceCategory
  unit: string
  price_per_unit: number
  minimum_quantity: number
  notes: string | null
}

// La creare, cantitatea inițială se înregistrează ca ajustare de inventar.
export type ResourceCreatePayload = ResourcePayload & {
  quantity: number
}

/** Filtrul de listare aplicat în API (SQL): categoria resursei și text în nume/categorie/unitate. */
export type ResourceListFilter = {
  category?: string
  q?: string
}

export type CategoryCounts = {
  total: number
  by_category: { category: string; count: number }[]
}

function filterParams(filter: ResourceListFilter = {}) {
  return Object.fromEntries(
    Object.entries(filter).filter(([, value]) => value !== undefined && value !== '')
  )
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

  getResourceById: (id: string) => api.get<Resource>(`/resources/${id}`).then((r) => r.data),

  createResource: (payload: ResourceCreatePayload) =>
    api.post<Resource>('/resources', payload).then((r) => r.data),

  updateResource: (id: string, payload: ResourcePayload) =>
    api.patch<Resource>(`/resources/${id}`, payload).then((r) => r.data),

  deleteResource: (id: string) => api.delete(`/resources/${id}`).then((r) => r.data),
}
