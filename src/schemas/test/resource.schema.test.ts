import { describe, expect, it } from 'vitest'
import {
  defaultUnitByCategory,
  resourceCategoryOptions,
  resourceCategoryValues,
  resourceFormSchema,
  resourceUnitLabel,
  resourceUnitOptions,
  resourceUnitValues,
} from '../resource.schema'

describe('resource.schema', () => {
  const valid = {
    name: 'Motorină',
    category: 'fuel',
    unit: 'L',
    pricePerUnit: '7.5',
    quantity: '10',
    minimumQuantity: '0',
    notes: '',
  }

  it('validează resursa și prețul', () => {
    expect(resourceFormSchema.safeParse(valid).success).toBe(true)
    expect(resourceFormSchema.safeParse({ ...valid, pricePerUnit: '' }).success).toBe(false)
    expect(resourceFormSchema.safeParse({ ...valid, pricePerUnit: 'abc' }).success).toBe(false)
    expect(resourceFormSchema.safeParse({ ...valid, pricePerUnit: '-1' }).success).toBe(false)
    expect(resourceFormSchema.safeParse({ ...valid, name: '' }).success).toBe(false)
  })
})

// T49: categoria și unitatea sunt pe resursă, din liste fixe.
describe('resource.schema – categoria și unitatea', () => {
  const valid = {
    name: 'Motorină',
    category: 'fuel',
    unit: 'L',
    pricePerUnit: '7.5',
    quantity: '10',
    minimumQuantity: '0',
    notes: '',
  }

  it('acceptă doar categoriile și unitățile din listă', () => {
    expect(resourceFormSchema.safeParse({ ...valid, category: 'water', unit: 'm3' }).success).toBe(
      true
    )
    const result = resourceFormSchema.safeParse({ ...valid, category: 'gaz', unit: 'galoane' })
    expect(result.success).toBe(false)
    expect(result.error!.issues.map((i) => [i.path[0], i.message])).toEqual([
      ['category', 'Alege categoria resursei.'],
      ['unit', 'Alege unitatea.'],
    ])
    expect(resourceFormSchema.safeParse({ ...valid, category: '', unit: '' }).success).toBe(false)
  })

  it('listele sunt complete și fiecare categorie are o unitate obișnuită din listă', () => {
    expect(resourceCategoryOptions.map((o) => o.value)).toEqual([...resourceCategoryValues])
    expect(resourceUnitOptions.map((o) => o.value)).toEqual([...resourceUnitValues])
    for (const category of resourceCategoryValues) {
      expect(resourceUnitValues).toContain(defaultUnitByCategory[category])
    }
    expect(resourceUnitLabel('m3')).toBe('m³')
    expect(resourceUnitLabel('kg')).toBe('kg')
    expect(resourceUnitLabel(undefined)).toBe('')
  })
})

describe('resource.schema – stocul', () => {
  const valid = {
    name: 'Motorină',
    category: 'fuel',
    unit: 'L',
    pricePerUnit: '7.5',
    quantity: '10',
    minimumQuantity: '0',
    notes: '',
  }

  it('validează cantitățile ca numere >= 0', () => {
    const result = resourceFormSchema.safeParse({ ...valid, quantity: 'x', minimumQuantity: '-1' })
    expect(result.success).toBe(false)
    // zod raportează toate regulile eșuate ale unui câmp, nu doar prima
    expect(result.error!.issues.map((i) => i.message)).toEqual([
      'Cantitatea trebuie să fie numerică.',
      'Cantitatea trebuie să fie mai mare sau egală cu 0.',
      'Cantitatea minimă trebuie să fie mai mare sau egală cu 0.',
    ])
    expect(resourceFormSchema.safeParse({ ...valid, quantity: '' }).success).toBe(false)
  })
})
