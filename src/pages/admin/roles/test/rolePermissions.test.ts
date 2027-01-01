import { describe, expect, it } from 'vitest'
import type { Permission } from '../../../../api/permissions.api'
import { groupPermissions, permissionsForScope, togglePermission } from '../rolePermissions'

const permission = (name: string, extra: Partial<Permission> = {}): Permission => ({
  id: name.length,
  name,
  description: name,
  ...extra,
})

const permissions = [
  permission('machines:write', { requires: ['machines:read'] }),
  permission('machines:read', { own_scope: true }),
  permission('field_operations:write', {
    requires: ['field_operations:read', 'machines:read'],
  }),
  permission('field_operations:execute', { requires: ['field_operations:read'], own_scope: true }),
  permission('field_operations:read', { own_scope: true }),
  permission('users:write', { admin_only: true }),
  permission('drone:read'),
]

describe('permisiunile unui rol', () => {
  it('sunt grupate pe module, în ordinea din meniu, fără cele ale administratorului', () => {
    const groups = groupPermissions(permissions).map(
      (g) => `${g.label}: ${g.items.map((i) => i.label).join(', ')}`
    )
    expect(groups).toEqual([
      'Operațiuni pe teren: Citire, Scriere, Pornire și finalizare',
      'Mașini: Citire, Scriere',
      'drone: Citire',
    ])
  })

  it('bifarea aduce ce îi trebuie, debifarea scoate ce depindea de ea', () => {
    const planner = togglePermission(new Set(), 'field_operations:write', permissions)
    expect([...planner].sort()).toEqual([
      'field_operations:read',
      'field_operations:write',
      'machines:read',
    ])
    const without = togglePermission(planner, 'machines:read', permissions)
    expect([...without]).toEqual(['field_operations:read'])
  })

  it('„doar ale lui” păstrează doar permisiunile potrivite', () => {
    const selected = new Set(['field_operations:read', 'field_operations:write', 'machines:read'])
    expect([...permissionsForScope(selected, 'own', permissions)]).toEqual([
      'field_operations:read',
      'machines:read',
    ])
    expect(permissionsForScope(selected, 'all', permissions)).toEqual(selected)
  })
})
