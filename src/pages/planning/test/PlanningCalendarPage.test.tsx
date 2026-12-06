import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { fieldOperationsApi, type FieldOperation } from '../../../api/fieldOperation.api'
import { operatorApi, type Operator } from '../../../api/operator.api'
import { machineApi, type Machine } from '../../../api/machine.api'
import { weatherApi, type ForecastDay } from '../../../api/weather.api'
import { settingsApi, type FarmSettings } from '../../../api/settings.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import PlanningCalendarPage from '../PlanningCalendarPage'

vi.mock('../../../api/fieldOperation.api')
vi.mock('../../../api/operator.api')
vi.mock('../../../api/machine.api')
vi.mock('../../../api/weather.api')
vi.mock('../../../api/settings.api')

// săptămâna 10–16 martie 2031: semănat de primăvară
const sowing = {
  id: 21,
  status: 'planned',
  field_id: 'f1',
  field_name: 'Tarla Est',
  operation_type: 'seeding',
  operation_type_name: 'Semănat',
  operator_id: 1,
  operator_name: 'Ion',
  machine_id: 5,
  machine_name: 'John Deere',
  planned_start_at: '2031-03-11T07:00:00+02:00',
  planned_end_at: '2031-03-12T15:00:00+02:00',
  support_crews: [
    { id: 1, role: 'supply', operator_id: 2, operator_name: 'Vasile', machine_id: 6 },
  ],
  conflicts: [],
  notes: '',
  completion_notes: '',
} as unknown as FieldOperation

const disking = {
  ...sowing,
  id: 22,
  status: 'in_progress',
  field_name: 'Tarla Vest',
  operation_type_name: 'Discuit',
  operator_id: 2,
  support_crews: [],
  planned_start_at: '2031-03-10T07:00:00+02:00',
  planned_end_at: '2031-03-10T15:00:00+02:00',
  conflicts: [
    {
      operation_id: 9,
      field_name: 'Tarla Sud',
      operation_type_name: 'Arat',
      status: 'planned',
      start_at: '2031-03-10T08:00:00+02:00',
      end_at: '2031-03-10T12:00:00+02:00',
      resources: ['operator'],
    },
  ],
} as unknown as FieldOperation

const day = (date: string, rain: number): ForecastDay => ({
  date,
  weather_code: rain > 0 ? 61 : 0,
  condition: rain > 0 ? 'Ploaie' : 'Senin',
  icon: rain > 0 ? 'rain' : 'sunny',
  temperature_min_c: 3,
  temperature_max_c: 14,
  precipitation_mm: rain,
  wind_max_kmh: 10,
})

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/planning" element={<PlanningCalendarPage />} />
    </Routes>,
    { route: '/planning?week=2031-03-12' }
  )
}

describe('PlanningCalendarPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(fieldOperationsApi.getAll).mockResolvedValue([sowing, disking])
    vi.mocked(operatorApi.getAllOperators).mockResolvedValue([
      { id: 1, name: 'Ion', status: 'active' },
      { id: 2, name: 'Vasile', status: 'active' },
      { id: 3, name: 'Elena', status: 'inactive' },
    ] as Operator[])
    vi.mocked(machineApi.getAllMachines).mockResolvedValue([
      { id: 5, name: 'John Deere', code: 'T-5', type: 'tractor', status: 'active' },
    ] as Machine[])
    vi.mocked(weatherApi.getForecast).mockResolvedValue({
      location: 'Ferma',
      source: 'Open-Meteo',
      fetched_at: '',
      days: [day('2031-03-10', 0), day('2031-03-11', 0), day('2031-03-12', 9.5)],
    })
    vi.mocked(weatherApi.getWarnings).mockResolvedValue([
      {
        field_operation_id: 21,
        days: [
          {
            date: '2031-03-12',
            condition: 'Ploaie',
            icon: 'rain',
            reasons: ['Ploaie 9,5 mm (prag 5 mm)'],
          },
        ],
      },
    ])
    vi.mocked(settingsApi.get).mockResolvedValue({
      work_day_start: '07:00',
      work_hours_per_day: 8,
    } as FarmSettings)
    vi.mocked(fieldOperationsApi.reschedule).mockResolvedValue(sowing)
  })

  it('arată săptămâna pe operatori, cu prognoza, suprapunerile și vremea nepotrivită', async () => {
    renderPage()

    expect(await screen.findByText('10 Mart. – 16 Mart. 2031')).toBeInTheDocument()
    expect(fieldOperationsApi.getAll).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'planned,in_progress', sort: 'planned_asc' })
    )
    expect(
      await screen.findByText(/2 lucrări în săptămână · 1 cu suprapuneri · 1 cu vreme nepotrivită/)
    ).toBeInTheDocument()

    // semănatul ține două zile: la Ion (principal) și la Vasile (aprovizionare)
    const ion = screen.getByRole('gridcell', { name: 'Ion, Miercuri 12 Martie' })
    expect(within(ion).getByText('Tarla Est')).toBeInTheDocument()
    expect(within(ion).getByLabelText('Vreme nepotrivită')).toBeInTheDocument()
    const vasileTuesday = screen.getByRole('gridcell', { name: 'Vasile, Marți 11 Martie' })
    expect(within(vasileTuesday).getByText(/aprovizionare/)).toBeInTheDocument()
    const vasileMonday = screen.getByRole('gridcell', { name: 'Vasile, Luni 10 Martie' })
    expect(within(vasileMonday).getByLabelText('Suprapunere')).toBeInTheDocument()
    // operatorul inactiv fără lucrări nu are rând
    expect(screen.queryByRole('rowheader', { name: /Elena/ })).not.toBeInTheDocument()
  })

  it('mută lucrarea planificată cu o zi mai târziu, cu aceleași ore', async () => {
    renderPage()

    const ion = await screen.findByRole('gridcell', { name: 'Ion, Marți 11 Martie' })
    await userEvent.click(within(ion).getByRole('button', { name: /Semănat, Tarla Est/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Mută cu o zi mai târziu' }))

    await waitFor(() =>
      expect(fieldOperationsApi.reschedule).toHaveBeenCalledWith(21, {
        planned_start_at: new Date('2031-03-12T07:00:00+02:00').toISOString(),
        planned_end_at: new Date('2031-03-13T15:00:00+02:00').toISOString(),
      })
    )
  })

  it('lucrarea în lucru nu se mai mută', async () => {
    renderPage()

    const vasile = await screen.findByRole('gridcell', { name: 'Vasile, Luni 10 Martie' })
    await userEvent.click(within(vasile).getByRole('button', { name: /Discuit/ }))
    expect(screen.getByRole('menuitem', { name: 'Deschide lucrarea' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /Mută/ })).not.toBeInTheDocument()
  })

  it('pe utilaje, rândurile sunt mașinile', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Utilaje' }))
    expect(await screen.findByRole('rowheader', { name: /John Deere/ })).toBeInTheDocument()
  })
})
