import type { WorkCheck } from './fieldOperation.api'
import { api } from './axios'
import { listParams, type PageParams, type Paginated } from './pagination'

export type Season = {
  id: number
  name: string
  start_date: string
  /** null cât timp sezonul e în curs */
  end_date?: string | null
  is_active: boolean
  notes: string
  created_at: string
  updated_at: string
}

export type SeasonPayload = {
  name: string
  start_date: string
  end_date?: string | null
  is_active: boolean
  notes: string
}

export type Crop = {
  id: number
  name: string
  code?: string | null
  category: string
  yield_unit: string
  notes: string
  /** Culoarea culturii, aceeași ca pe harta fermei (#RRGGBB). */
  color: string
  harvest_resource_id?: number | null
  /** După câți ani poate reveni pe același teren; lipsă = fără regulă (T154). */
  rotation_years?: number | null
  created_at: string
  updated_at: string
}

export type CropPayload = {
  name: string
  code?: string | null
  category: string
  yield_unit: string
  notes: string
  rotation_years?: number | null
}

export type CropVarietyKind = 'hybrid' | 'variety'

/** Hibrid sau soi al unei culturi din catalog; pe un teren, într-un sezon, se seamănă unul singur. */
export type CropVariety = {
  id: number
  crop_id: number
  crop_name: string
  yield_unit: string
  name: string
  kind: CropVarietyKind
  producer: string
  maturity_group: string
  notes: string
  /** Arhivat: rămâne în istoric, dar nu mai poate fi ales pe o cultură nouă. */
  archived: boolean
  archived_at?: string | null
  /** Cum a mers pe terenuri, în toate sezoanele. */
  field_crops_count: number
  seasons_count: number
  total_area_ha: number
  avg_yield_per_ha?: number | null
  /** Sămânța din stoc legată de hibrid. */
  seed_resources: { resource_id: number; name: string; unit: string; quantity: number }[]
  created_at: string
  updated_at: string
}

export type CropVarietyPayload = {
  /** Doar la creare: hibridul nu se mută la altă cultură. */
  crop_id?: number
  name: string
  kind: CropVarietyKind
  producer: string
  maturity_group: string
  notes: string
  archived?: boolean
}

export type CropVarietyFilter = { crop_id?: number; include_archived?: boolean }

/** Pe un teren e cel mult o cultură deschisă; lucrările noi merg implicit la ea. */
export type FieldCropStatus = 'open' | 'closed' | 'compromised'

export type FieldCrop = {
  /** Doar în răspunsul închiderii: lucrările planificate anulate (T151). */
  canceled_works?: number[]
  id: number
  field_id: string
  field_name: string
  field_area_ha?: number | null
  season_id: number
  season_name: string
  season_start: string
  season_end: string
  crop_id: number
  crop_name: string
  yield_unit: string
  /** Hibridul sau soiul semănat, dacă a fost ales. */
  variety_id?: number | null
  variety_name?: string | null
  variety_kind?: CropVarietyKind | null
  status: FieldCropStatus
  closed_at?: string | null
  planted_area_ha?: number | null
  planted_at?: string | null
  harvested_at?: string | null
  production_total?: number | null
  expected_yield_per_ha?: number | null
  yield_per_ha?: number | null
  notes: string
  harvest_recorded_quantity?: number | null
  harvest_recorded_at?: string | null
  created_at: string
  updated_at: string
}

export type HarvestResult = {
  field_crop: FieldCrop
  movement?: {
    id: number
    movement_type: 'in' | 'out' | 'adjustment'
    quantity_delta: number
    resulting_quantity: number
  } | null
}

export type FieldCropPayload = {
  field_id: string
  season_id: number
  crop_id: number
  variety_id?: number | null
  planted_area_ha?: number | null
  planted_at?: string | null
  harvested_at?: string | null
  production_total?: number | null
  expected_yield_per_ha?: number | null
  notes: string
  /** Doar la creare: o cultură istorică se poate crea direct închisă (cu closed_at). */
  status?: FieldCropStatus
  closed_at?: string | null
}

export type FieldCropClosePayload = {
  status: Exclude<FieldCropStatus, 'open'>
  closed_at: string
  production_total?: number | null
  notes?: string | null
  /** Ce se întâmplă cu lucrările planificate; obligatoriu dacă există vreuna (T151). */
  open_works?: 'cancel' | 'keep'
}

/** Producția legată de o lucrare care aduce recolta, în unitatea culturii (T152). */
export type WorkHarvest = {
  operation_id: number
  field_crop_id: number
  crop_name: string
  unit: string
  crop_status: FieldCropStatus
  /** Trecută pe lucrare; null = încă nu. */
  quantity: number | null
  production_total: number | null
  recorded_quantity: number
  area_ha: number | null
}

/** O lucrare neanulată a unei culturi pe teren, cu cultura și hibridul template-ului (T151). */
export type FieldCropWork = {
  id: number
  name: string
  operation_type: string
  status: 'planned' | 'in_progress' | 'completed'
  planned_start_at?: string | null
  template_crop_id?: number | null
  template_variety_id?: number | null
  template_variety_name: string
}

export type FieldCropFilter = {
  season_id?: number
  crop_id?: number
  field_id?: string
  status?: FieldCropStatus
}

export const cropsApi = {
  getSeasonsPage: (params: PageParams) =>
    api.get<Paginated<Season>>('/seasons', { params }).then((r) => r.data),
  getCropsPage: (params: PageParams) =>
    api.get<Paginated<Crop>>('/crops', { params }).then((r) => r.data),
  getFieldCropsPage: (params: FieldCropFilter & PageParams & { q?: string }) =>
    api
      .get<Paginated<FieldCrop>>('/field-crops', { params: listParams(params) })
      .then((r) => r.data),
  getSeasons: () => api.get<Season[]>('/seasons').then((r) => r.data),
  createSeason: (payload: SeasonPayload) =>
    api.post<Season>('/seasons', payload).then((r) => r.data),
  updateSeason: (id: number, payload: SeasonPayload) =>
    api.patch<Season>(`/seasons/${id}`, payload).then((r) => r.data),
  deleteSeason: (id: number) => api.delete(`/seasons/${id}`).then((r) => r.data),

  getCrops: () => api.get<Crop[]>('/crops').then((r) => r.data),
  createCrop: (payload: CropPayload) => api.post<Crop>('/crops', payload).then((r) => r.data),
  updateCrop: (id: number, payload: CropPayload) =>
    api.patch<Crop>(`/crops/${id}`, payload).then((r) => r.data),
  deleteCrop: (id: number) => api.delete(`/crops/${id}`).then((r) => r.data),

  getCropVarieties: (filter: CropVarietyFilter = {}) =>
    api
      .get<CropVariety[]>('/crop-varieties', {
        params: {
          crop_id: filter.crop_id || undefined,
          include_archived: filter.include_archived ? 'true' : undefined,
        },
      })
      .then((r) => r.data),
  createCropVariety: (payload: CropVarietyPayload) =>
    api.post<CropVariety>('/crop-varieties', payload).then((r) => r.data),
  updateCropVariety: (id: number, payload: CropVarietyPayload) =>
    api.patch<CropVariety>(`/crop-varieties/${id}`, payload).then((r) => r.data),
  deleteCropVariety: (id: number) => api.delete(`/crop-varieties/${id}`).then((r) => r.data),

  getFieldCrops: (filter: FieldCropFilter = {}) =>
    api
      .get<FieldCrop[]>('/field-crops', {
        params: Object.fromEntries(
          Object.entries(filter).filter(([, value]) => value !== undefined && value !== '')
        ),
      })
      .then((r) => r.data),
  createFieldCrop: (payload: FieldCropPayload) =>
    api.post<FieldCrop>('/field-crops', payload).then((r) => r.data),
  updateFieldCrop: (id: number, payload: FieldCropPayload) =>
    api.patch<FieldCrop>(`/field-crops/${id}`, payload).then((r) => r.data),
  deleteFieldCrop: (id: number) => api.delete(`/field-crops/${id}`).then((r) => r.data),
  recordHarvest: (id: number) =>
    api.post<HarvestResult>(`/field-crops/${id}/harvest`).then((r) => r.data),
  getWorkHarvest: (operationId: number) =>
    api
      .get<{ harvest: WorkHarvest | null }>(`/field-operations/${operationId}/harvest`)
      .then((r) => r.data.harvest),
  recordWorkHarvest: (operationId: number, quantity: number, toStock: boolean) =>
    api
      .post<{
        harvest: WorkHarvest
      }>(`/field-operations/${operationId}/harvest`, { quantity, to_stock: toStock })
      .then((r) => r.data.harvest),
  checkRotation: (params: {
    field_id: string
    season_id: number
    crop_id: number
    exclude_id?: number
  }) => api.get<WorkCheck[]>('/field-crops/rotation-check', { params }).then((r) => r.data),
  getFieldCropWorks: (id: number) =>
    api.get<FieldCropWork[]>(`/field-crops/${id}/works`).then((r) => r.data),
  closeFieldCrop: (id: number, payload: FieldCropClosePayload) =>
    api.post<FieldCrop>(`/field-crops/${id}/close`, payload).then((r) => r.data),
  reopenFieldCrop: (id: number) =>
    api.post<FieldCrop>(`/field-crops/${id}/reopen`).then((r) => r.data),
}
