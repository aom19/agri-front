import { api } from './axios'
import type { OperationTypeValue } from '../schemas/operation.schema'

/** O lucrare din pachet: template-ul și ziua de început față de prima lucrare (0 = aceeași zi). */
export type OperationPackageStep = {
  id?: number
  position: number
  template_id: number
  offset_days: number
  template_name?: string
  operation_type?: OperationTypeValue
  operation_label?: string
  /** Cultura template-ului (T107); lipsește la lucrările potrivite oricărei culturi (ex. discuit). */
  crop_id?: number | null
  crop_name?: string
  /** Hibridul pentru care e scris template-ul; lipsește la cele pentru toată cultura. */
  crop_variety_id?: number | null
  crop_variety_name?: string
  /** Template-ul a fost șters după ce a intrat în pachet. */
  template_deleted?: boolean
}

/** Pachet de lucrări (T58): template-uri care se planifică împreună pe un teren. */
export type OperationPackage = {
  id: number
  name: string
  description: string
  steps: OperationPackageStep[]
  created_at: string
  updated_at: string
}

export type OperationPackagePayload = {
  name: string
  description: string
  steps: { template_id: number; offset_days: number }[]
}

export const operationPackageApi = {
  getAll: () => api.get<OperationPackage[]>('/operation-packages').then((r) => r.data),

  create: (payload: OperationPackagePayload) =>
    api.post<OperationPackage>('/operation-packages', payload).then((r) => r.data),

  update: (id: number, payload: OperationPackagePayload) =>
    api.patch<OperationPackage>(`/operation-packages/${id}`, payload).then((r) => r.data),

  delete: (id: number) => api.delete(`/operation-packages/${id}`).then((r) => r.data),
}
