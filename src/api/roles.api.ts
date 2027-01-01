import { api } from './axios'
import type { Permission } from './permissions.api'

/** Ce date vede un rol, în limita permisiunilor: doar lucrările lui sau toată ferma (T148). */
export type DataScope = 'own' | 'all'

export type Role = {
  id: number
  code: string
  name: string
  description: string
  data_scope: DataScope
  /** Conturile cu acest rol, inclusiv cele dezactivate. */
  user_count: number
  /** Administratorul: nu se modifică. */
  locked: boolean
  /** Rol de bază: nu se șterge. */
  system: boolean
  created_at: string
}

export type RolePayload = {
  name: string
  description: string
  data_scope: DataScope
  permissions: string[]
}

export const rolesApi = {
  getAll: () => api.get<Role[]>('/roles').then((r) => r.data),
  getRolePermissions: (id: string) =>
    api.get<Permission[]>(`/roles/${id}/permissions`).then((r) => r.data),
  create: (payload: RolePayload) => api.post<Role>('/roles', payload).then((r) => r.data),
  update: (id: number, payload: RolePayload) =>
    api.put<Role>(`/roles/${id}`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/roles/${id}`).then(() => undefined),
}
