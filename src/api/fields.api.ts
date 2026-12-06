import { api } from './axios'
import { listParams, type PageParams, type Paginated } from './pagination'

export type GeoJSONPolygon = {
  type: 'Polygon'
  coordinates: number[][][]
}

export type Field = {
  id: string
  name: string
  cadastral_number?: string | null
  area_ha: number | null
  /** null: terenul nu are încă contur pe hartă (ex. importat fără poligon, T75). */
  geometry: GeoJSONPolygon | null
  created_at: string
  updated_at: string
}

export type UpsertFieldRequest = {
  name: string
  cadastral_number?: string | null
  area_ha?: number | null
  /** null: fără contur; atunci suprafața e obligatorie. */
  geometry: GeoJSONPolygon | null
}

/** Rezultatul importului (T75): cu probleme nu se salvează nimic. */
export type FieldImportResponse = { created: number; fields: Field[] }
export type FieldImportProblem = { index: number; message: string }

export type FieldListParams = PageParams & {
  /** Nume sau număr cadastral. */
  q?: string
  min_area?: number
  max_area?: number
  sort?: 'name' | 'area'
  order?: 'asc' | 'desc'
}

export type FieldPage = Paginated<Field> & { total_area_ha: number }

export const fieldsApi = {
  /** O pagină de terenuri, cu suprafața totală a tuturor celor filtrate. */
  getPage: (params: FieldListParams) =>
    api.get<FieldPage>('/fields', { params: listParams(params) }).then((r) => r.data),
  getAll: () => api.get<Field[]>('/fields').then((r) => r.data),
  getById: (id: string) => api.get<Field>(`/fields/${id}`).then((r) => r.data),
  create: (payload: UpsertFieldRequest) => api.post<Field>('/fields', payload).then((r) => r.data),
  update: (id: string, payload: UpsertFieldRequest) =>
    api.patch<Field>(`/fields/${id}`, payload).then((r) => r.data),
  delete: (id: string) => api.delete(`/fields/${id}`),
  /** Import din fișier (T75): toate sau niciunul; cu probleme, răspuns 400 cu `problems`. */
  importMany: (fields: UpsertFieldRequest[]) =>
    api.post<FieldImportResponse>('/fields/import', { fields }).then((r) => r.data),
}
