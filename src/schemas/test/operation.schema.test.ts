import { describe, expect, it } from 'vitest'
import {
  isOperationType,
  operationFilterLabel,
  operationFilterParams,
  operationGroupFilterValue,
  operationGroupLabel,
  operationGroupOptions,
  operationGroupValues,
  operationTemplateFormSchema,
  operationTypeLabel,
  operationTypeOptions,
  operationTypesOfGroup,
  operationTypeValues,
} from '../operation.schema'

describe('operation.schema', () => {
  it('fiecare lucrare are o etichetă și o grupă', () => {
    expect(operationTypeOptions.map((o) => o.value)).toEqual([...operationTypeValues])
    expect(operationGroupOptions.map((o) => o.value)).toEqual([...operationGroupValues])
    expect(operationTypeLabel('seeding')).toBe('Semănat')
    expect(operationTypeLabel('baling')).toBe('Balotat')
    expect(operationTypeLabel('mulching')).toBe('mulching')
    expect(operationTypeLabel(null)).toBe('')
    expect(isOperationType('harvesting')).toBe(true)
    expect(isOperationType('3')).toBe(false)
  })

  it('lucrările sunt ordonate pe grupe, iar fiecare grupă are lucrări', () => {
    const groupOrder = operationTypeOptions.map((o) => operationGroupValues.indexOf(o.group))
    expect(groupOrder).toEqual([...groupOrder].sort((a, b) => a - b))
    for (const group of operationGroupValues) {
      expect(operationTypesOfGroup(group).length).toBeGreaterThan(0)
    }
    expect(operationTypesOfGroup('harvesting').map((o) => o.label)).toEqual([
      'Recoltat',
      'Cosit',
      'Greblat',
      'Balotat',
    ])
    expect(operationGroupLabel('crop_protection')).toBe('Protecția plantelor')
  })

  it('filtrul alege o lucrare sau o grupă întreagă', () => {
    expect(operationFilterParams('baling')).toEqual({ operation_type: 'baling' })
    expect(operationFilterParams(operationGroupFilterValue('harvesting'))).toEqual({
      operation_group: 'harvesting',
    })
    expect(operationFilterParams('group:x')).toEqual({})
    expect(operationFilterParams('')).toEqual({})
    expect(operationFilterLabel('group:harvesting')).toBe('Recoltare, toate lucrările')
    expect(operationFilterLabel('baling')).toBe('Balotat')
    expect(operationFilterLabel('')).toBeUndefined()
  })

  it('validează template-ul', () => {
    const valid = {
      name: 'Balotat lucernă',
      operationType: 'baling',
      unit: 'ha',
      description: '',
      cropId: '',
      cropVarietyId: '',
    }
    expect(operationTemplateFormSchema.safeParse(valid).success).toBe(true)
    const result = operationTemplateFormSchema.safeParse({
      ...valid,
      name: '',
      operationType: '',
      unit: ' ',
    })
    expect(result.success).toBe(false)
    expect(result.error!.issues.map((i) => i.path[0])).toEqual(['name', 'operationType', 'unit'])
    expect(result.error!.issues[1].message).toBe('Tipul operațiunii este obligatoriu.')
    expect(
      operationTemplateFormSchema.safeParse({ ...valid, operationType: 'mulching' }).success
    ).toBe(false)
  })
})
