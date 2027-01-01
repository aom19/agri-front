import { api } from './axios'
import type { Season } from './crops.api'
import type { OperationGroupValue, OperationTypeValue } from '../schemas/operation.schema'

// Harta fermei (/map): terenurile ca GeoJSON, cu proprietăți calculate în backend.

export type MapPolygon = {
  type: 'Polygon' | 'MultiPolygon'
  coordinates: number[][][] | number[][][][]
}

export type MapFeature<P> = {
  type: 'Feature'
  geometry: MapPolygon
  properties: P
}

// ─── Culturi ─────────────────────────────────────────────────────────────────

export type MapCropProperties = {
  field_id: string
  name: string
  area_ha: number | null
  crop_id: number | null
  crop_name: string | null
  /** hibridul sau soiul semănat, dacă a fost ales */
  variety_name: string | null
  /** hex; null când terenul nu are cultură în sezon */
  color: string | null
  /** YYYY-MM-DD */
  seeded_at: string | null
  days_since_seeding: number | null
  last_work_type: OperationTypeValue | null
  last_work_label: string | null
  last_work_date: string | null
}

export type MapCropSummary = {
  crop_id: number
  crop_name: string
  color: string
  fields_count: number
  total_area_ha: number
}

export type MapCropsResponse = {
  type: 'FeatureCollection'
  season: Season | null
  features: MapFeature<MapCropProperties>[]
  summary: MapCropSummary[]
  fields_without_crop: number
  fields_without_crop_area_ha: number
}

// ─── Lucrări: etapa curentă a fiecărui teren ─────────────────────────────────

/** in_progress = lucrarea e în desfășurare; done = ultima finalizată; none = nicio lucrare efectuată */
export type MapStageStatus = 'in_progress' | 'done' | 'none'

export type MapWorkProperties = {
  field_id: string
  name: string
  area_ha: number | null
  /** tipul operațiunii în desfășurare sau al ultimei finalizate */
  stage: OperationTypeValue | null
  stage_label: string | null
  /** hex; null când terenul nu are nicio lucrare efectuată */
  stage_color: string | null
  stage_status: MapStageStatus
  stage_date: string | null
  days_in_stage: number | null
  next_work_type: OperationTypeValue | null
  next_work_label: string | null
  next_work_date: string | null
}

/** Un rând din legenda hărții lucrărilor: o lucrare de pe hartă, cu grupa ei. */
export type MapStageSummary = {
  stage: OperationTypeValue
  label: string
  group: OperationGroupValue | ''
  group_label: string
  color: string
  fields_count: number
  in_progress_count: number
  total_area_ha: number
}

export type MapWorksResponse = {
  type: 'FeatureCollection'
  features: MapFeature<MapWorkProperties>[]
  summary: MapStageSummary[]
  fields_without_works: number
  fields_without_works_area_ha: number
}

// ─── Lucrările unui teren ────────────────────────────────────────────────────

export type MapWorkResource = {
  resource_id: number
  resource_name: string
  quantity: number
  unit: string
  cost: number | null
}

export type MapFieldWork = {
  id: number
  type: OperationTypeValue
  type_label: string
  template_name: string | null
  status: 'planned' | 'in_progress' | 'completed' | 'canceled'
  planned_start_at: string | null
  planned_end_at: string | null
  actual_start_at: string | null
  actual_end_at: string | null
  machine_name: string | null
  implement_name: string | null
  operator_name: string | null
  resources: MapWorkResource[]
  total_cost: number
}

/** ultimele lucrări ale terenului, cele mai recente întâi */
export type MapFieldWorksResponse = {
  field_id: string
  field_name: string
  works: MapFieldWork[]
  total_cost: number
}

export const mapApi = {
  getCrops: (seasonId?: number) =>
    api
      .get<MapCropsResponse>('/map/crops', { params: seasonId ? { season_id: seasonId } : {} })
      .then((r) => r.data),

  getWorks: () => api.get<MapWorksResponse>('/map/works').then((r) => r.data),

  getFieldWorks: (fieldId: string, limit?: number) =>
    api
      .get<MapFieldWorksResponse>(`/map/fields/${fieldId}/works`, {
        params: limit ? { limit } : {},
      })
      .then((r) => r.data),
}
