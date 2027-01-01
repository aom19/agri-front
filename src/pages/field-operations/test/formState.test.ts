import { describe, expect, it } from 'vitest'
import type { FieldOperation } from '../../../api/fieldOperation.api'
import {
  fieldOperationToFormState,
  formStatusOptions,
  formStateToPayload,
  initialFieldOperationFormState,
  templateFits,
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
    const state = { ...initialFieldOperationFormState, field_id: 'f1', field_crop_id: '4' }
    expect(validateFieldOperation(state)).toEqual({ operation_type: 'Alege tipul operațiunii.' })
  })

  // T150: fără cultură pe teren nu se fac lucrări
  it('cere o cultură pe terenul ales', () => {
    const state = {
      ...initialFieldOperationFormState,
      field_id: 'f1',
      operation_type: 'plowing' as const,
    }
    expect(validateFieldOperation(state)).toEqual({
      field_crop_id: 'Lucrarea are nevoie de o cultură pe teren.',
    })
  })

  it('template-urile se potrivesc culturii și hibridului de pe teren', () => {
    const glosa = { crop_id: 1, variety_id: 11 }
    const noHybrid = { crop_id: 1, variety_id: null }
    const general = {}
    const crop = { crop_id: 1 }
    const own = { crop_id: 1, crop_variety_id: 11 }
    const otherHybrid = { crop_id: 1, crop_variety_id: 12 }
    const otherCrop = { crop_id: 2, crop_variety_id: 21 }
    const all = [general, crop, own, otherHybrid, otherCrop]
    expect(all.filter((t) => templateFits(t, glosa))).toEqual([general, crop, own])
    expect(all.filter((t) => templateFits(t, noHybrid))).toEqual([general, crop, own, otherHybrid])
    expect(all.filter((t) => templateFits(t, null))).toEqual([general])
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

  // T105: suprafața lucrării nu poate depăși terenul
  it('refuză o suprafață mai mare decât terenul', () => {
    const plan = (area: string) => ({
      ...initialFieldOperationFormState,
      field_id: 'f1',
      operation_type: 'plowing' as const,
      area_planned_ha: area,
    })
    expect(validateFieldOperation(plan('500'), 5).area_planned_ha).toBe(
      'Terenul are 5 ha; lucrarea nu poate fi mai mare.'
    )
    expect(validateFieldOperation(plan('12.6'), 12.5).area_planned_ha).toBe(
      'Terenul are 12,5 ha; lucrarea nu poate fi mai mare.'
    )
    for (const area of ['5', '5.004', '2.5', '']) {
      expect(validateFieldOperation(plan(area), 5).area_planned_ha, area).toBeUndefined()
    }
    // terenul fără suprafață nu are limită
    expect(validateFieldOperation(plan('500'), null).area_planned_ha).toBeUndefined()
    expect(validateFieldOperation(plan('-1'), 5).area_planned_ha).toBe(
      'Suprafața nu poate fi negativă.'
    )
  })
})
