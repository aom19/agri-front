import { api } from './axios'

export type Permission = {
  id: number
  name: string
  description: string
  /** Permisiunile fără de care aceasta nu ajută; serverul le adaugă singur la rol. */
  requires?: string[]
  /** Rămâne doar la administrator. */
  admin_only?: boolean
  /** Se poate da unui rol care vede doar lucrările lui. */
  own_scope?: boolean
}

export const permissionsApi = {
  getMyPermissions: () => api.get<Permission[]>('/auth/me/permissions').then((r) => r.data),

  getAllPermissions: () => api.get<Permission[]>('/permissions').then((r) => r.data),

  getPermissionById: (id: string) => api.get<Permission>(`/permissions/${id}`).then((r) => r.data),
}
