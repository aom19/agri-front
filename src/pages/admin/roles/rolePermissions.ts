import type { Permission } from '../../../api/permissions.api'
import type { DataScope } from '../../../api/roles.api'

// Modulele în ordinea și cu numele din meniu; un modul nou, încă nelistat, apare la sfârșit.
const moduleLabels: Record<string, string> = {
  field_operations: 'Operațiuni pe teren',
  notifications: 'Notificări',
  dashboard: 'Tablou de bord',
  reports: 'Rapoarte',
  ai_analysis: 'Analiză AI',
  map: 'Hartă fermă',
  fields: 'Terenuri',
  crops: 'Culturi și sezoane',
  machines: 'Mașini',
  refuels: 'Alimentări',
  implements: 'Echipament agricol',
  operators: 'Operatori',
  resources: 'Stocuri, achiziții și vânzări',
  operations: 'Template-uri și pachete de lucrări',
  settings: 'Setări fermă',
  users: 'Utilizatori',
  roles: 'Roluri',
  audit: 'Jurnal audit',
}
const moduleOrder = Object.keys(moduleLabels)

const actionLabels: Record<string, string> = {
  read: 'Citire',
  write: 'Scriere',
  execute: 'Pornire și finalizare',
}
const actionOrder = Object.keys(actionLabels)

export type PermissionGroup = {
  module: string
  label: string
  items: { permission: Permission; label: string }[]
}

const split = (name: string) => {
  const [module, action = ''] = name.split(':')
  return { module, action }
}

/** „Mașini (scriere)”: o permisiune pe înțeles, de exemplu în jurnalul de audit. */
export function permissionLabel(name: string): string {
  const { module, action } = split(name)
  if (!moduleLabels[module] || !actionLabels[action]) return name
  return `${moduleLabels[module]} (${actionLabels[action].toLowerCase()})`
}

const rank = (order: string[], value: string) => {
  const index = order.indexOf(value)
  return index < 0 ? order.length : index
}

/** Permisiunile care se pot da unui rol, pe module. Cele rezervate administratorului lipsesc. */
export function groupPermissions(permissions: Permission[]): PermissionGroup[] {
  const groups = new Map<string, PermissionGroup>()
  for (const permission of permissions) {
    if (permission.admin_only) continue
    const { module, action } = split(permission.name)
    const group = groups.get(module) ?? { module, label: moduleLabels[module] ?? module, items: [] }
    group.items.push({ permission, label: actionLabels[action] ?? permission.name })
    groups.set(module, group)
  }
  const sorted = [...groups.values()].sort(
    (a, b) => rank(moduleOrder, a.module) - rank(moduleOrder, b.module)
  )
  for (const group of sorted) {
    group.items.sort(
      (a, b) =>
        rank(actionOrder, split(a.permission.name).action) -
        rank(actionOrder, split(b.permission.name).action)
    )
  }
  return sorted
}

/**
 * Bifează sau debifează o permisiune. La bifare vin și cele de care depinde (scrierea aduce
 * citirea); la debifare pleacă și cele care aveau nevoie de ea. Serverul aplică aceeași regulă.
 */
export function togglePermission(
  selected: ReadonlySet<string>,
  name: string,
  permissions: Permission[]
): Set<string> {
  const next = new Set(selected)
  const requires = new Map(permissions.map((p) => [p.name, p.requires ?? []]))
  const add = (current: string) => {
    if (next.has(current)) return
    next.add(current)
    requires.get(current)?.forEach(add)
  }
  const remove = (current: string) => {
    if (!next.delete(current)) return
    for (const [other, needed] of requires) if (needed.includes(current)) remove(other)
  }
  if (selected.has(name)) remove(name)
  else add(name)
  return next
}

/** Păstrează doar permisiunile potrivite cu datele pe care le vede rolul. */
export function permissionsForScope(
  selected: ReadonlySet<string>,
  scope: DataScope,
  permissions: Permission[]
): Set<string> {
  if (scope === 'all') return new Set(selected)
  const allowed = new Set(permissions.filter((p) => p.own_scope).map((p) => p.name))
  return new Set([...selected].filter((name) => allowed.has(name)))
}

export const dataScopeLabels: Record<DataScope, string> = {
  own: 'Doar ale lui',
  all: 'Toate',
}
