import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Field } from '../../../../api/fields.api'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../../../test/utils'
import FieldOperationForm from '../FieldOperationForm'
import {
  initialFieldOperationFormState,
  type FieldOperationFormMode,
  type FieldOperationFormState,
} from '../../formState'
import type { OperationTemplate } from '../../../../api/operation.api'
import type { Machine } from '../../../../api/machine.api'
import type { Implement } from '../../../../api/implement.api'
import type { Operator } from '../../../../api/operator.api'
import { weatherApi, type WeatherForecast } from '../../../../api/weather.api'

vi.mock('../../../../api/weather.api')

// T56: „Recoltare grâu” cere o combină și propune 1–2 transporturi (tractor sau camionetă cu remorcă).
const harvestTemplate = {
  id: 3,
  operation_type: 'harvesting',
  name: 'Recoltare grâu',
  description: '',
  unit: 'ha',
  created_at: '',
  updated_at: '',
  machine_types: ['combine'],
  implement_types: ['header'],
  support_crews: [
    {
      role: 'transport',
      machine_types: ['tractor', 'small_truck'],
      implement_types: ['trailer'],
      min_count: 1,
      max_count: 2,
    },
  ],
} as OperationTemplate

const machines = [
  { id: 1, name: 'Combina Claas', type: 'combine', status: 'active' },
  { id: 2, name: 'Tractor MTZ', type: 'tractor', status: 'active' },
  { id: 3, name: 'Dacia Duster', type: 'car', status: 'active' },
  { id: 4, name: 'Tractor vechi', type: 'tractor', status: 'inactive' },
] as Machine[]

const implementItems = [
  { id: 10, name: 'Header 9m', type: 'header', status: 'active' },
  { id: 11, name: 'Remorcă 12t', type: 'trailer', status: 'active' },
] as Implement[]

function Harness({
  initial,
  templates = [harvestTemplate],
  operators = [],
  mode = 'create',
  fields = [],
  savedStatus,
}: {
  initial: FieldOperationFormState
  templates?: OperationTemplate[]
  operators?: Operator[]
  mode?: FieldOperationFormMode
  fields?: Field[]
  savedStatus?: FieldOperationFormState['status']
}) {
  const [state, setState] = useState(initial)
  return (
    <FieldOperationForm
      mode={mode}
      state={state}
      errors={{}}
      fields={fields}
      operationTemplates={templates}
      machines={machines}
      implementItems={implementItems}
      operators={operators}
      savedStatus={savedStatus}
      onChange={setState}
    />
  )
}

const optionsOf = async (label: string, container: HTMLElement = document.body) => {
  await userEvent.click(within(container).getByRole('combobox', { name: label }))
  const names = within(screen.getByRole('listbox'))
    .getAllByRole('option')
    .map((o) => o.textContent)
  await userEvent.keyboard('{Escape}')
  return names
}

describe('FieldOperationForm cu template cu echipaje', () => {
  it('aduce rândul de transport propus și filtrează utilajele pe rol', async () => {
    renderWithProviders(
      <Harness initial={{ ...initialFieldOperationFormState, operation_type: 'harvesting' }} />
    )

    await userEvent.click(screen.getByRole('combobox', { name: 'Template (opțional)' }))
    await userEvent.click(screen.getByRole('option', { name: /Recoltare grâu/ }))

    expect(screen.getByLabelText('Echipajul de sprijin 1')).toBeInTheDocument()
    expect(screen.queryByLabelText('Echipajul de sprijin 2')).not.toBeInTheDocument()
    expect(
      screen.getByText('Transport 1–2 (Tractor, Camionetă cu Remorcă)', { exact: false })
    ).toBeInTheDocument()

    // echipajul principal: doar combina; transportul: tractorul și remorca
    expect(await optionsOf('Mașină')).toEqual(['Neatribuit', 'Combina Claas • Combină'])
    const crew = screen.getByLabelText('Echipajul de sprijin 1')
    expect(await optionsOf('Utilaj', crew)).toEqual(['Fără utilaj', 'Tractor MTZ • Tractor'])
    expect(await optionsOf('Echipament', crew)).toEqual([
      'Fără echipament',
      'Remorcă 12t • Remorcă',
    ])

    // al doilea transport e propus; al treilea depășește ce cere template-ul
    await userEvent.click(screen.getByRole('button', { name: 'Adaugă echipaj de sprijin' }))
    expect(screen.queryByText(/propune cel mult/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Adaugă echipaj de sprijin' }))
    expect(screen.getByText(/propune cel mult 2 transport; ai 3/)).toBeInTheDocument()
  }, 20000)
})

// T80: zilele planificate apar cu prognoza; cele peste pragurile template-ului dau avertisment.
describe('FieldOperationForm cu prognoza meteo', () => {
  const sprayTemplate = {
    id: 4,
    operation_type: 'herbicide_application',
    name: 'Erbicidat',
    description: '',
    unit: 'ha',
    created_at: '',
    updated_at: '',
    weather_limits: {
      max_precipitation_mm: 2,
      max_wind_kmh: 15,
      min_temperature_c: null,
      max_temperature_c: null,
    },
  } as OperationTemplate
  const day = (date: string, precipitation: number, wind: number) => ({
    date,
    weather_code: precipitation > 0 ? 61 : 0,
    condition: precipitation > 0 ? 'Ploaie' : 'Senin',
    icon: precipitation > 0 ? ('rain' as const) : ('sunny' as const),
    temperature_min_c: 8,
    temperature_max_c: 18,
    precipitation_mm: precipitation,
    wind_max_kmh: wind,
  })
  const forecast: WeatherForecast = {
    location: 'Ferma',
    source: 'Open-Meteo',
    fetched_at: '',
    days: [day('2026-12-06', 0, 5), day('2026-12-07', 8.4, 22), day('2026-12-08', 0, 9)],
  }

  it('marchează ziua cu ploaie și vânt peste prag', async () => {
    vi.mocked(weatherApi.getForecast).mockResolvedValue(forecast)
    renderWithProviders(
      <Harness
        templates={[sprayTemplate]}
        initial={{
          ...initialFieldOperationFormState,
          operation_template_id: '4',
          planned_start_at: '2026-12-07T08:00',
          planned_end_at: '2026-12-08T18:00',
        }}
      />
    )

    expect(
      await screen.findByText(/O zi din plan are vreme nepotrivită pentru „Erbicidat”/)
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Ploaie 8,4 mm \(prag 2 mm\), Vânt 22 km\/h \(prag 15 km\/h\)/)
    ).toBeInTheDocument()
    // doar zilele din plan, nu toată prognoza
    expect(
      within(screen.getByRole('list', { name: 'Prognoza pe zile' })).getAllByRole('listitem')
    ).toHaveLength(2)
  })
})

// T94: corecturile găsite la testul fluxului complet teren → lucrări → stoc.
describe('FieldOperationForm, corecturi T94', () => {
  const operators = [{ id: 7, name: 'Vasile Operator' }] as Operator[]

  it('utilajele inactive nu se pot alege, dar cel deja atribuit rămâne vizibil', async () => {
    const { unmount } = renderWithProviders(
      <Harness initial={{ ...initialFieldOperationFormState, operation_type: 'plowing' }} />
    )
    expect(await optionsOf('Mașină')).not.toContain('Tractor vechi • Tractor')
    unmount()

    renderWithProviders(
      <Harness
        initial={{ ...initialFieldOperationFormState, operation_type: 'plowing', machine_id: '4' }}
      />
    )
    expect(await optionsOf('Mașină')).toContain('Tractor vechi • Tractor')
  })

  it('schimbarea utilajului păstrează operatorul ales', async () => {
    renderWithProviders(
      <Harness
        initial={{
          ...initialFieldOperationFormState,
          operation_type: 'plowing',
          machine_id: '1',
          operator_id: '7',
        }}
        operators={operators}
      />
    )
    await userEvent.click(screen.getByRole('combobox', { name: 'Mașină' }))
    await userEvent.click(screen.getByRole('option', { name: /Tractor MTZ/ }))
    expect(screen.getByRole('combobox', { name: 'Operator' })).toHaveTextContent('Vasile Operator')
  })
})

// T97: o lucrare nu poate fi pornită sau finalizată din formular (fără consum și ore reale)
describe('FieldOperationForm, câmpul Status', () => {
  it('o lucrare planificată poate fi doar anulată', async () => {
    renderWithProviders(<Harness mode="edit" initial={initialFieldOperationFormState} />)
    expect(await optionsOf('Status')).toEqual(['Planificată', 'Anulată'])
    expect(screen.getByText(/finalizarea se fac din butoanele lucrării/)).toBeInTheDocument()
  })

  // T105: formularul arată cât de mare poate fi lucrarea
  it('arată limita suprafeței după terenul ales', () => {
    const field = { id: 'f1', name: 'Lot Nord', area_ha: 12.5 } as Field
    renderWithProviders(
      <Harness
        fields={[field]}
        initial={{ ...initialFieldOperationFormState, field_id: 'f1', area_planned_ha: '12.5' }}
      />
    )
    expect(screen.getByText('Cel mult 12,5 ha, cât are terenul')).toBeInTheDocument()
    expect(screen.getByLabelText('Suprafață (ha)')).toHaveAttribute('max', '12.5')
  })

  it('o lucrare nouă e planificată', () => {
    renderWithProviders(<Harness initial={initialFieldOperationFormState} />)
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Planificată')
  })

  it('o lucrare în lucru își păstrează statusul', () => {
    renderWithProviders(
      <Harness mode="edit" initial={{ ...initialFieldOperationFormState, status: 'in_progress' }} />
    )
    const status = screen.getByRole('combobox', { name: 'Status' })
    expect(status).toHaveAttribute('aria-disabled', 'true')
    expect(status).toHaveTextContent('În lucru')
  })
})

describe('FieldOperationForm – lucrare încheiată (T133)', () => {
  const initial: FieldOperationFormState = {
    ...initialFieldOperationFormState,
    field_id: 'f1',
    operation_type: 'harvesting',
    operation_template_id: '3',
    machine_id: '1',
    area_planned_ha: '5',
    status: 'completed',
  }
  const fields = [{ id: 'f1', name: 'Lot 1', area_ha: 5 }] as Field[]
  const locked = ['Teren', 'Tip operațiune', 'Template (opțional)', 'Cultură', 'Mașină', 'Operator']

  it('la una finalizată se pot schimba doar notele', async () => {
    renderWithProviders(
      <Harness mode="edit" savedStatus="completed" initial={initial} fields={fields} />
    )
    for (const name of [...locked, 'Echipament', 'Status']) {
      expect(
        screen.getByRole('combobox', { name: new RegExp(name.split(' (')[0]) })
      ).toHaveAttribute('aria-disabled', 'true')
    }
    expect(screen.getByLabelText('Suprafață (ha)')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Adaugă/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Se mai pot schimba doar notele/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Note'), 'observație')
    expect(screen.getByLabelText('Note')).toHaveValue('observație')
  })

  it('una anulată poate fi readusă la planificată; restul rămâne blocat până la salvare', async () => {
    renderWithProviders(
      <Harness
        mode="edit"
        savedStatus="canceled"
        initial={{ ...initial, status: 'canceled' }}
        fields={fields}
      />
    )
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    await userEvent.click(screen.getByRole('option', { name: 'Planificată' }))
    expect(screen.getByRole('combobox', { name: 'Mașină' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(screen.getByText(/treci-o pe „Planificată”/)).toBeInTheDocument()
  })
})
