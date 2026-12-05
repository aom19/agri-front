import { describe, expect, it } from 'vitest'
import type { FieldOperation } from '../../../api/fieldOperation.api'
import { conflictParamsFromForm } from '../conflict.helpers'
import type { OperationTemplate } from '../../../api/operation.api'
import {
  applyTemplateCrews,
  crewCountLabel,
  crewOfOperator,
  operationCrews,
  supportCrewsLabel,
  templateCrewRules,
} from '../crews'
import {
  fieldOperationToFormState,
  formStateToPayload,
  initialFieldOperationFormState,
  newSupportCrew,
  supportCrewProblems,
  validateFieldOperation,
  type FieldOperationFormState,
} from '../formState'

// T55: o recoltare cu combina (Ion) și două tractoare de transport (Ana, Mihai).
const harvest = {
  id: 9,
  field_id: 'f1',
  status: 'planned',
  operation_type: 'harvesting',
  notes: '',
  machine_id: 1,
  machine_name: 'Combină',
  operator_id: 7,
  operator_name: 'Ion',
  support_crews: [
    {
      id: 50,
      role: 'transport',
      machine_id: 2,
      machine_name: 'Fendt',
      operator_id: 8,
      operator_name: 'Ana',
    },
    {
      id: 51,
      role: 'transport',
      machine_id: 3,
      machine_name: 'JD',
      operator_id: 9,
      operator_name: 'Mihai',
    },
  ],
} as FieldOperation

function formWith(crews: Partial<FieldOperationFormState['support_crews'][number]>[]) {
  return {
    ...initialFieldOperationFormState,
    field_id: 'f1',
    operation_type: 'harvesting' as const,
    machine_id: '1',
    operator_id: '7',
    planned_start_at: '2026-07-10T08:00',
    support_crews: crews.map((crew) => ({ ...newSupportCrew(), ...crew })),
  }
}

describe('echipajele lucrării', () => {
  it('principalul e primul, iar fiecare operator își găsește echipajul', () => {
    expect(operationCrews(harvest).map((c) => [c.role, c.operatorName])).toEqual([
      ['main', 'Ion'],
      ['transport', 'Ana'],
      ['transport', 'Mihai'],
    ])
    expect(crewOfOperator(harvest, 9)?.machineName).toBe('JD')
    expect(crewOfOperator(harvest, 7)?.role).toBe('main')
    expect(crewOfOperator(harvest, 99)).toBeNull()
    expect(supportCrewsLabel(harvest)).toBe('+2 echipaje')
    expect(supportCrewsLabel({ ...harvest, support_crews: [] })).toBe('')
  })

  it('formularul păstrează id-ul echipajului și trimite numere', () => {
    const state = fieldOperationToFormState(harvest)
    expect(state.support_crews).toHaveLength(2)
    expect(formStateToPayload(state).support_crews).toEqual([
      { id: 50, role: 'transport', machine_id: 2, implement_id: null, operator_id: 8 },
      { id: 51, role: 'transport', machine_id: 3, implement_id: null, operator_id: 9 },
    ])
  })

  it('semnalează echipajul gol și resursa aleasă de două ori', () => {
    const state = formWith([
      { key: 'a' },
      { key: 'b', machine_id: '1' },
      { key: 'c', machine_id: '2', operator_id: '8' },
      { key: 'd', operator_id: '8' },
    ])
    expect(supportCrewProblems(state)).toEqual({
      a: 'Alege cel puțin un utilaj sau un operator.',
      b: 'Utilajul e deja în alt echipaj al lucrării.',
      d: 'Operatorul e deja în alt echipaj al lucrării.',
    })
    expect(validateFieldOperation(state).support_crews).toBe('Verifică echipajele de sprijin.')
    expect(validateFieldOperation(formWith([{ machine_id: '2' }])).support_crews).toBeUndefined()
  })

  it('verifică suprapunerile pentru resursele tuturor echipajelor', () => {
    const params = conflictParamsFromForm(
      formWith([
        { machine_id: '2', operator_id: '8' },
        { machine_id: '3', implement_id: '4' },
      ]),
      9
    )
    expect(params).toMatchObject({
      exclude_id: 9,
      machine_id: '1,2,3',
      operator_id: '7,8',
      implement_id: '4',
    })
  })
})

describe('echipajele propuse de template (T56)', () => {
  const template = {
    support_crews: [
      {
        role: 'transport',
        machine_types: ['tractor'],
        implement_types: ['trailer'],
        min_count: 1,
        max_count: 2,
      },
      { role: 'supply', machine_types: [], implement_types: [], min_count: 0, max_count: 1 },
    ],
  } as unknown as OperationTemplate

  it('păstrează echipajele completate, scoate rândurile goale și completează până la minim', () => {
    const filled = { ...newSupportCrew('supply'), operator_id: '8' }
    const empty = newSupportCrew('transport')
    const crews = applyTemplateCrews([filled, empty], template)
    expect(crews).toHaveLength(2)
    expect(crews[0]).toBe(filled)
    expect(crews[1]).toMatchObject({ role: 'transport', machine_id: '', operator_id: '' })

    // un transport deja completat ajunge pentru minimul de 1
    const transport = { ...newSupportCrew('transport'), machine_id: '2' }
    expect(applyTemplateCrews([transport], template)).toEqual([transport])
    // fără template, rămân doar cele completate
    expect(applyTemplateCrews([empty, transport], null)).toEqual([transport])
  })

  it('arată câte echipaje propune template-ul', () => {
    const rules = templateCrewRules(template)
    expect(rules.transport).toMatchObject({ min: 1, max: 2, machineTypes: ['tractor'] })
    expect(crewCountLabel(1, 2)).toBe('1–2')
    expect(crewCountLabel(2, 2)).toBe('2')
    expect(crewCountLabel(0, 1)).toBe('până la 1')
  })
})
