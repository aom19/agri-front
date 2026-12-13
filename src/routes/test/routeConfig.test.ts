import { describe, expect, it } from 'vitest'
import type { DataScope } from '../../api/roles.api'
import { findNavLabel, isNavPathActive, navConfig, visibleNavSections } from '../routeConfig'

describe('routeConfig', () => {
  it('isNavPathActive tratează rădăcina exact și sub-paginile prin prefix', () => {
    expect(isNavPathActive('/', '/')).toBe(true)
    expect(isNavPathActive('/machines', '/')).toBe(false)
    expect(isNavPathActive('/machines', '/machines')).toBe(true)
    expect(isNavPathActive('/machines/12', '/machines')).toBe(true)
    expect(isNavPathActive('/machinesx', '/machines')).toBe(false)
  })

  it('findNavLabel alege cea mai lungă potrivire, inclusiv din grupuri', () => {
    expect(findNavLabel('/')).toBe('Tablou de bord')
    expect(findNavLabel('/admin/users/5')).toBe('Utilizatori')
    expect(findNavLabel('/admin/resource-types')).toBeUndefined()
    expect(findNavLabel('/resources')).toBe('Stocuri')
    expect(findNavLabel('/resources/4')).toBe('Stocuri')
    expect(findNavLabel('/purchases-sales')).toBe('Achiziții și vânzări')
    expect(findNavLabel('/weather-map')).toBe('Hartă meteo')
    expect(findNavLabel('/map')).toBe('Hartă fermă')
    expect(findNavLabel('/necunoscut')).toBeUndefined()
  })

  it('configurația meniului are secțiuni cu frunze și grupuri', () => {
    expect(navConfig[0].label).toBeUndefined()
    const groups = navConfig.flatMap((s) => s.items).filter((i) => i.type === 'group')
    expect(groups.map((g) => g.label)).toEqual(['Nomenclatoare', 'Administrare'])
  })

  const menu = (permissions: string[], scope?: DataScope) =>
    visibleNavSections(new Set(permissions), scope).flatMap((section) =>
      section.items.flatMap((item) =>
        item.type === 'leaf' ? [item.label] : item.children.map((c) => `${item.label} › ${c.label}`)
      )
    )

  // T70 (T43), T148: meniul vine din permisiuni și din ce date vede rolul, nu din numele lui
  it('cine vede doar lucrările lui are raportul propriu, nu activitatea fermei', () => {
    const operator = ['field_operations:read', 'field_operations:execute', 'notifications:read']
    const expected = ['Tablou de bord', 'Rapoartele mele', 'Operațiuni pe teren', 'Alocări']
    expect(menu(operator, 'own')).toEqual(expected)
    const withMachines = menu([...operator, 'machines:read'], 'own')
    expect(withMachines).toContain('Mașini')
    expect(withMachines).not.toContain('Alimentări')
    expect(menu(['machines:read'], 'all')).toContain('Alimentări')
  })

  it('managerul vede ferma, fără administrarea conturilor', () => {
    const items = menu(
      [
        'reports:read',
        'map:read',
        'field_operations:read',
        'crops:read',
        'fields:read',
        'operations:read',
      ],
      'all'
    )
    expect(items).toContain('Nomenclatoare › Template-uri')
    expect(items).not.toContain('Rapoartele mele')
    expect(items.some((i) => i.startsWith('Administrare'))).toBe(false)
  })

  it('o secțiune fără nicio intrare vizibilă dispare', () => {
    const sections = visibleNavSections(new Set(), 'all')
    expect(sections.map((s) => s.label)).toEqual([undefined])
  })
})
