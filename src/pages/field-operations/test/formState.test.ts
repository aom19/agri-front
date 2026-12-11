import { describe, expect, it } from 'vitest'
import type { FieldOperation } from '../../../api/fieldOperation.api'
import {
  fieldOperationToFormState,
  formStatusOptions,
  formStateToPayload,
  initialFieldOperationFormState,
  validateFieldOperation,
  withFieldArea,
} from '../formState'

describe('formState', () => {
  it('trimite tipul propriu doar pentru operațiunea fără template', () => {
    const manual = {
      ...initialFieldOperationFormState,
      field_id: 'f1',
      operation_type: 'seeding' as const,
    }
    expect(formStateToPayload(manual)).toMatchObject({
      operation_type: 'seeding',
      operation_template_id: null,
    })
    expect(formStateToPayload({ ...manual, operation_template_id: '3' })).toMatchObject({
      operation_type: null,
      operation_template_id: 3,
    })
  })

  it('tipul e obligatoriu în formular', () => {
    expect(validateFieldOperation({ ...initialFieldOperationFormState, field_id: 'f1' })).toEqual({
      operation_type: 'Alege tipul operațiunii.',
    })
  })

  it('o operațiune cu template se deschide cu tipul template-ului', () => {
    const item = {
      field_id: 'f1',
      operation_type: 'spraying',
      operation_template_id: 3,
      notes: '',
      status: 'planned',
    } as FieldOperation
    expect(fieldOperationToFormState(item)).toMatchObject({
      operation_type: 'spraying',
      operation_template_id: '3',
    })
  })
})

// T94: lucrarea creată din pagina terenului primește suprafața terenului.
describe('withFieldArea', () => {
  const fields = [
    { id: 'f1', area_ha: 5 },
    { id: 'f2', area_ha: null },
  ]

  it('ia suprafața terenului ales', () => {
    const state = withFieldArea({ ...initialFieldOperationFormState, field_id: 'f1' }, fields)
    expect(state.area_planned_ha).toBe('5')
  })

  it('păstrează suprafața deja completată și nu inventează una', () => {
    const typed = { ...initialFieldOperationFormState, field_id: 'f1', area_planned_ha: '2' }
    expect(withFieldArea(typed, fields)).toBe(typed)
    const noArea = { ...initialFieldOperationFormState, field_id: 'f2' }
    expect(withFieldArea(noArea, fields)).toBe(noArea)
    const noField = { ...initialFieldOperationFormState }
    expect(withFieldArea(noField, fields)).toBe(noField)
  })

  // T97: pornirea și finalizarea au butoanele lor; din formular doar planificată ↔ anulată
  it('din formular statusul e doar planificată sau anulată', () => {
    expect(formStatusOptions('create', 'planned')).toEqual(['planned'])
    expect(formStatusOptions('edit', 'planned')).toEqual(['planned', 'canceled'])
    expect(formStatusOptions('edit', 'canceled')).toEqual(['planned', 'canceled'])
    expect(formStatusOptions('edit', 'in_progress')).toEqual(['in_progress'])
    expect(formStatusOptions('edit', 'completed')).toEqual(['completed'])
  })
})
