import { describe, expect, it } from 'vitest'
import type { ReportOperationTypeStat } from '../../../api/reports.api'
import { operationStatNameColumn, operationStatRows, sumByOperationGroup } from '../operationGroups'

const stat = (
  operation_type: ReportOperationTypeStat['operation_type'],
  operation_type_name: string,
  operation_group: ReportOperationTypeStat['operation_group'],
  operation_group_name: string,
  total: number
): ReportOperationTypeStat => ({
  operation_type,
  operation_type_name,
  operation_group,
  operation_group_name,
  total,
  completed: total - 1,
  canceled: 1,
  area_ha: total * 10,
  estimated_cost: total * 100,
})

// cum vin din API: pe grupe, în ordinea sezonului
const byType = [
  stat('plowing', 'Arat', 'soil_preparation', 'Pregătire sol', 3),
  stat('seeding', 'Semănat', 'seeding', 'Semănat', 2),
  stat('harvesting', 'Recoltat', 'harvesting', 'Recoltare', 4),
  stat('baling', 'Balotat', 'harvesting', 'Recoltare', 1),
]

describe('operationGroups', () => {
  it('adună lucrările pe grupe, în ordinea sezonului', () => {
    const groups = sumByOperationGroup([...byType].reverse())
    expect(groups.map((g) => [g.operation_group_name, g.total, g.canceled, g.area_ha])).toEqual([
      ['Pregătire sol', 3, 1, 30],
      ['Semănat', 2, 1, 20],
      ['Recoltare', 5, 2, 50],
    ])
  })

  it('tabelul arată grupa, iar dedesubt lucrările ei: Recoltare → Balotat', () => {
    const rows = operationStatRows(byType)
    expect(rows.map((r) => [r.level, r.name, r.total])).toEqual([
      ['group', 'Pregătire sol', 3],
      ['work', 'Arat', 3],
      // Semănat are o singură lucrare posibilă: un singur rând
      ['group', 'Semănat', 2],
      ['group', 'Recoltare', 5],
      ['work', 'Recoltat', 4],
      ['work', 'Balotat', 1],
    ])
    const baling = rows.find((r) => r.key === 'baling')!
    expect(operationStatNameColumn.csv!(baling)).toBe('Recoltare → Balotat')
  })
})
