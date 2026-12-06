import type { FC } from 'react'
import type { SvgIconProps } from '@mui/material'
import {
  DashboardOutlined,
  AssessmentOutlined,
  EventNoteOutlined,
  AssignmentOutlined,
  GrassOutlined,
  LandscapeOutlined,
  AgricultureOutlined,
  PrecisionManufacturingOutlined,
  PeopleOutlined,
  WarehouseOutlined,
  ReceiptLongOutlined,
  TuneOutlined,
  AccountTreeOutlined,
  PlaylistAddCheckOutlined,
  AdminPanelSettingsOutlined,
  PeopleAltOutlined,
  SecurityOutlined,
  VpnKeyOutlined,
  HistoryOutlined,
  SpaOutlined,
  MapOutlined,
  SettingsOutlined,
  LocalGasStationOutlined,
  CalendarMonthOutlined,
} from '@mui/icons-material'
type IconComponent = FC<SvgIconProps>
export type NavLeaf = {
  type: 'leaf'
  label: string
  path: string
  icon: IconComponent
  permission?: string
  /** Role codes (lowercase) for which the entry is hidden even if the permission is granted. */
  hiddenForRoles?: string[]
  /** Role codes (lowercase) that alone see the entry; others don't, whatever their permissions. */
  onlyForRoles?: string[]
}

export type NavGroup = {
  type: 'group'
  label: string
  icon: IconComponent
  children: NavLeaf[]
  hiddenForRoles?: string[]
}

export type NavItem = NavLeaf | NavGroup

/** A titled block of the sidebar; the first section has no title. */
export type NavSection = {
  label?: string
  items: NavItem[]
}

// Ordinea urmează fluxul de lucru: privire de ansamblu → activitatea zilnică →
// ce deține ferma → configurări folosite rar (restrânse în grupuri).
export const navConfig: NavSection[] = [
  {
    items: [
      {
        type: 'leaf',
        label: 'Tablou de bord',
        path: '/',
        icon: DashboardOutlined,
        // no permission → visible to all authenticated users
      },
      {
        type: 'leaf',
        label: 'Rapoarte',
        path: '/reports',
        icon: AssessmentOutlined,
        permission: 'reports:read',
      },
      {
        type: 'leaf',
        label: 'Hartă fermă',
        path: '/map',
        icon: MapOutlined,
        permission: 'map:read',
      },
      {
        type: 'leaf',
        label: 'Rapoartele mele',
        path: '/my-reports',
        icon: AssessmentOutlined,
        permission: 'field_operations:read',
        onlyForRoles: ['operator'],
      },
    ],
  },
  {
    label: 'Activitate',
    items: [
      {
        type: 'leaf',
        label: 'Operațiuni pe teren',
        path: '/field-operations',
        icon: EventNoteOutlined,
        permission: 'field_operations:read',
      },
      {
        type: 'leaf',
        label: 'Calendar',
        path: '/planning',
        icon: CalendarMonthOutlined,
        permission: 'field_operations:write',
        hiddenForRoles: ['operator'],
      },
      {
        type: 'leaf',
        label: 'Alocări',
        path: '/assignments',
        icon: AssignmentOutlined,
        permission: 'field_operations:read',
      },
      {
        type: 'leaf',
        label: 'Alimentări',
        path: '/refuels',
        icon: LocalGasStationOutlined,
        permission: 'machines:read',
        hiddenForRoles: ['operator'],
      },
      {
        type: 'leaf',
        label: 'Culturi',
        path: '/crops',
        icon: GrassOutlined,
        permission: 'crops:read',
        hiddenForRoles: ['operator'],
      },
      {
        type: 'leaf',
        label: 'Sezoane',
        path: '/seasons',
        icon: EventNoteOutlined,
        permission: 'crops:read',
        hiddenForRoles: ['operator'],
      },
    ],
  },
  {
    label: 'Fermă',
    items: [
      {
        type: 'leaf',
        label: 'Terenuri',
        path: '/fields',
        icon: LandscapeOutlined,
        permission: 'fields:read',
      },
      {
        type: 'leaf',
        label: 'Mașini',
        path: '/machines',
        icon: AgricultureOutlined,
        permission: 'machines:read',
      },
      {
        type: 'leaf',
        label: 'Echipament agricol',
        path: '/implements',
        icon: PrecisionManufacturingOutlined,
        permission: 'implements:read',
      },
      {
        type: 'leaf',
        label: 'Operatori',
        path: '/operators',
        icon: PeopleOutlined,
        permission: 'operators:read',
      },
      {
        type: 'leaf',
        label: 'Stocuri',
        path: '/resources',
        icon: WarehouseOutlined,
        permission: 'resources:read',
      },
      {
        type: 'leaf',
        label: 'Achiziții și vânzări',
        path: '/purchases-sales',
        icon: ReceiptLongOutlined,
        permission: 'resources:read',
        hiddenForRoles: ['operator'],
      },
    ],
  },
  {
    label: 'Configurare',
    items: [
      {
        type: 'group',
        label: 'Nomenclatoare',
        icon: TuneOutlined,
        hiddenForRoles: ['operator'],
        children: [
          {
            type: 'leaf',
            label: 'Catalog culturi',
            path: '/crop-catalog',
            icon: SpaOutlined,
            permission: 'crops:read',
          },
          {
            type: 'leaf',
            label: 'Template-uri',
            path: '/operation-templates',
            icon: AccountTreeOutlined,
            permission: 'operations:read',
          },
          {
            type: 'leaf',
            label: 'Pachete de lucrări',
            path: '/operation-packages',
            icon: PlaylistAddCheckOutlined,
            permission: 'operations:read',
          },
        ],
      },
      {
        type: 'leaf',
        label: 'Setări fermă',
        path: '/farm-settings',
        icon: SettingsOutlined,
        permission: 'settings:write',
      },
      {
        type: 'group',
        label: 'Administrare',
        icon: AdminPanelSettingsOutlined,
        children: [
          {
            type: 'leaf',
            label: 'Utilizatori',
            path: '/admin/users',
            icon: PeopleAltOutlined,
            permission: 'users:read',
          },
          {
            type: 'leaf',
            label: 'Roluri',
            path: '/admin/roles',
            icon: SecurityOutlined,
            permission: 'roles:read',
          },
          {
            type: 'leaf',
            label: 'Permisiuni',
            path: '/admin/permissions',
            icon: VpnKeyOutlined,
            permission: 'roles:read',
          },
          {
            type: 'leaf',
            label: 'Jurnal audit',
            path: '/admin/audit',
            icon: HistoryOutlined,
            permission: 'audit:read',
          },
        ],
      },
    ],
  },
]

/**
 * Meniul pe care îl vede un cont: intrările fără permisiune sau ascunse pentru rolul lui dispar,
 * la fel grupurile și secțiunile rămase goale.
 */
export function visibleNavSections(
  permissions: ReadonlySet<string>,
  role: string | undefined,
  sections: NavSection[] = navConfig
): NavSection[] {
  const can = (permission?: string) => !permission || permissions.has(permission)
  const hiddenForRole = (item: { hiddenForRoles?: string[]; onlyForRoles?: string[] }) =>
    Boolean(role && item.hiddenForRoles?.includes(role)) ||
    Boolean(item.onlyForRoles && !(role && item.onlyForRoles.includes(role)))

  return sections.flatMap((section) => {
    const items = section.items.flatMap((item): NavItem[] => {
      if (hiddenForRole(item)) return []
      if (item.type === 'leaf') return can(item.permission) ? [item] : []
      const children = item.children.filter((c) => can(c.permission) && !hiddenForRole(c))
      return children.length > 0 ? [{ ...item, children }] : []
    })
    return items.length > 0 ? [{ ...section, items }] : []
  })
}

/** True when `pathname` is `path` itself or one of its sub-pages (e.g. /machines/12). */
export function isNavPathActive(pathname: string, path: string): boolean {
  if (path === '/') return pathname === '/'
  return pathname === path || pathname.startsWith(`${path}/`)
}

/** Returns the nav label for a given pathname, matching sub-pages to their menu entry. */
export function findNavLabel(pathname: string): string | undefined {
  const leaves = navConfig.flatMap((section) =>
    section.items.flatMap((item) => (item.type === 'leaf' ? [item] : item.children))
  )
  // Longest matching path wins, so /admin/users/5 resolves to "Utilizatori".
  const match = leaves
    .filter((leaf) => isNavPathActive(pathname, leaf.path))
    .sort((a, b) => b.path.length - a.path.length)[0]
  if (match) return match.label
  if (pathname === '/weather-map') return 'Hartă meteo'
  return undefined
}
