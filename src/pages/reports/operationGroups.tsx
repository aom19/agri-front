import { Typography } from '@mui/material'
import type { ReportOperationTypeStat } from '../../api/reports.api'
import {
  operationGroupLabel,
  operationGroupValues,
  operationTypesOfGroup,
  type OperationGroupValue,
} from '../../schemas/operation.schema'
import type { ReportColumn } from './components/ReportTable'

/** Totalurile unei grupe de lucrări (Recoltare = recoltat + cosit + greblat + balotat). */
export type OperationGroupStat = {
  operation_group: OperationGroupValue
  operation_group_name: string
  total: number
  completed: number
  canceled: number
  area_ha: number
  estimated_cost: number
}

/** Un rând din tabelul „pe grupe”: totalul grupei sau, sub el, o lucrare a ei. */
export type OperationStatRow = OperationGroupStat & {
  level: 'group' | 'work'
  key: string
  name: string
}

const groupIndex = (group: string) => {
  const index = (operationGroupValues as readonly string[]).indexOf(group)
  return index === -1 ? operationGroupValues.length : index
}

/** Lucrările adunate pe grupe, în ordinea grupelor dintr-un sezon. */
export function sumByOperationGroup(byType: ReportOperationTypeStat[]): OperationGroupStat[] {
  const groups = new Map<string, OperationGroupStat>()
  for (const row of byType) {
    const group = groups.get(row.operation_group) ?? {
      operation_group: row.operation_group,
      operation_group_name: row.operation_group_name || operationGroupLabel(row.operation_group),
      total: 0,
      completed: 0,
      canceled: 0,
      area_ha: 0,
      estimated_cost: 0,
    }
    group.total += row.total
    group.completed += row.completed
    group.canceled += row.canceled
    group.area_ha += row.area_ha
    group.estimated_cost += row.estimated_cost
    groups.set(row.operation_group, group)
  }
  return [...groups.values()].sort(
    (a, b) => groupIndex(a.operation_group) - groupIndex(b.operation_group)
  )
}

/**
 * Rândurile tabelului: fiecare grupă cu totalul ei, iar dedesubt lucrările ei. O grupă cu o
 * singură lucrare posibilă (Semănat, Fertilizare) rămâne un singur rând.
 */
export function operationStatRows(byType: ReportOperationTypeStat[]): OperationStatRow[] {
  return sumByOperationGroup(byType).flatMap((group) => {
    const groupRow: OperationStatRow = {
      ...group,
      level: 'group',
      key: `group:${group.operation_group}`,
      name: group.operation_group_name,
    }
    if (operationTypesOfGroup(group.operation_group).length <= 1) return [groupRow]
    const works = byType
      .filter((row) => row.operation_group === group.operation_group)
      .map<OperationStatRow>((row) => ({
        ...group,
        total: row.total,
        completed: row.completed,
        canceled: row.canceled,
        area_ha: row.area_ha,
        estimated_cost: row.estimated_cost,
        level: 'work',
        key: row.operation_type,
        name: row.operation_type_name,
      }))
    return [groupRow, ...works]
  })
}

/** Coloana „Lucrare”: grupa îngroșată, lucrările ei indentate dedesubt. */
export const operationStatNameColumn: ReportColumn<OperationStatRow> = {
  key: 'name',
  label: 'Grupă / lucrare',
  render: (row) =>
    row.level === 'group' ? (
      <Typography component="span" sx={{ fontSize: 'inherit', fontWeight: 700 }}>
        {row.name}
      </Typography>
    ) : (
      <Typography
        component="span"
        sx={{ fontSize: 'inherit', pl: 2, display: 'inline-block', color: 'text.secondary' }}
      >
        {row.name}
      </Typography>
    ),
  csv: (row) => (row.level === 'group' ? row.name : `${row.operation_group_name} → ${row.name}`),
}
