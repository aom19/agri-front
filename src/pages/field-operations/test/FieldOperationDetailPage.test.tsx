import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { fieldOperationsApi, type FieldOperation } from '../../../api/fieldOperation.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { profileApi, type UserProfile } from '../../../api/profile.api'
import { weatherApi } from '../../../api/weather.api'
import type { AxiosResponse } from 'axios'
import { renderWithProviders, setAuth } from '../../../test/utils'
import FieldOperationDetailPage from '../FieldOperationDetailPage'

vi.mock('../../../api/fieldOperation.api')
vi.mock('../../../api/permissions.api')
vi.mock('../../../api/profile.api')
vi.mock('../../../api/weather.api')

const planned = {
  id: 7,
  status: 'planned',
  field_id: 'f1',
  field_name: 'Lot Nord',
  operation_type_name: 'Arat',
  notes: '',
  completion_notes: '',
} as FieldOperation

function permissions(...names: string[]): Permission[] {
  return names.map((name, index) => ({ id: index + 1, name, description: '' }))
}

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/field-operations/:id" element={<FieldOperationDetailPage />} />
    </Routes>,
    { route: '/field-operations/7' }
  )
}

// T10: o singură confirmare, nesalvată, înainte de start; mașina și echipamentul le verifică API-ul.
describe('FieldOperationDetailPage – pornirea lucrării', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('field_operations:read', 'field_operations:execute')
    )
    vi.mocked(fieldOperationsApi.start).mockResolvedValue({ ...planned, status: 'in_progress' })
  })

  it('pornește lucrarea după o singură confirmare', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue(planned)
    renderPage()

    const confirm = await screen.findByRole('checkbox', {
      name: 'Am verificat utilajul și terenul',
    })
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    const start = screen.getByRole('button', { name: 'Încep lucrul' })
    expect(start).toBeDisabled()

    await userEvent.click(confirm)
    expect(start).toBeEnabled()
    await userEvent.click(start)
    await waitFor(() => expect(fieldOperationsApi.start).toHaveBeenCalledWith(7))
  })

  it('nu se poate porni cu mașina în mentenanță', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue({
      ...planned,
      machine_id: 2,
      machine_name: 'Tractor',
      machine_status: 'maintenance',
    })
    renderPage()

    expect(await screen.findByText('Lucrarea nu poate fi pornită.')).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: 'Am verificat utilajul și terenul' })
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Resurse indisponibile' })).toBeDisabled()
  })

  it('fără permisiunea de start nu afișează confirmarea', async () => {
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('field_operations:read')
    )
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue(planned)
    renderPage()

    expect((await screen.findAllByText('Lot Nord')).length).toBeGreaterThan(0)
    await waitFor(() => expect(permissionsApi.getMyPermissions).toHaveBeenCalled())
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start lucrare' })).not.toBeInTheDocument()
  })
})

// T55: operatorul de transport vede lucrarea și echipajele, dar n-o pornește.
describe('FieldOperationDetailPage – echipaje', { timeout: 20000 }, () => {
  const harvest = {
    ...planned,
    operation_type_name: 'Recoltare',
    machine_name: 'Combină',
    operator_id: 7,
    operator_name: 'Ion',
    support_crews: [
      {
        id: 50,
        role: 'transport',
        machine_name: 'Fendt',
        machine_status: 'active',
        operator_id: 1,
        operator_name: 'Ana',
      },
      {
        id: 51,
        role: 'transport',
        machine_name: 'JD',
        machine_status: 'active',
        operator_id: 9,
        operator_name: 'Mihai',
      },
    ],
  } as FieldOperation

  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    // utilizatorul curent (din profil) e Ana, pe primul tractor de transport
    vi.mocked(profileApi.get).mockResolvedValue({
      data: { user_id: 1 } as UserProfile,
    } as AxiosResponse<UserProfile>)
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('field_operations:read', 'field_operations:execute')
    )
  })

  it('arată toate echipajele și ascunde pornirea pentru echipajul de sprijin', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue(harvest)
    renderPage()

    expect(await screen.findByText('Echipaje (3)')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Ești în echipajul de transport, cu Fendt.')
    expect(screen.queryByRole('button', { name: 'Start lucrare' })).not.toBeInTheDocument()
  })

  it('un tractor de transport în service blochează pornirea', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue({
      ...harvest,
      operator_id: 1,
      support_crews: [
        { id: 51, role: 'transport', machine_name: 'JD', machine_status: 'maintenance' },
      ],
    } as FieldOperation)
    renderPage()

    expect(await screen.findByText('Lucrarea nu poate fi pornită.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resurse indisponibile' })).toBeDisabled()
  })
})

// T60: o lucrare pe 3 zile se oprește seara cu progresul și se reia a doua zi.
describe('FieldOperationDetailPage – zile de lucru', { timeout: 20000 }, () => {
  const multiDay = {
    ...planned,
    status: 'in_progress',
    area_planned_ha: 30,
    progress_percent: 40,
    multi_day: true,
    planned_work_hours: 24,
    planned_work_days: 3,
    work_hours_per_day: 8,
    worked_hours: 10,
  } as FieldOperation

  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('field_operations:read', 'field_operations:execute')
    )
    vi.mocked(fieldOperationsApi.sessions).mockResolvedValue([])
  })

  it('seara, „Opresc pentru azi” e butonul principal și trimite progresul ales', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue({
      ...multiDay,
      open_session_started_at: '2026-11-03T05:00:00Z',
    })
    vi.mocked(fieldOperationsApi.stop).mockResolvedValue({ ...multiDay, progress_percent: 50 })
    renderPage()

    expect(await screen.findByText('În lucru · 40%')).toBeInTheDocument()
    expect(screen.getByText('24 h în 3 zile')).toBeInTheDocument()
    const stop = screen.getByRole('button', { name: 'Opresc pentru azi' })
    expect(stop.className).toContain('contained')
    expect(screen.getByRole('button', { name: 'Am terminat' }).className).toContain('outlined')

    await userEvent.click(stop)
    // pornește de la 50% (peste cele 40% de ieri); 15 ha din 30
    expect(await screen.findByText('≈ 15 ha din 30 ha')).toBeInTheDocument()
    const slider = screen.getByRole('slider', { name: 'Cât e gata din lucrare' })
    slider.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('≈ 18 ha din 30 ha')).toBeInTheDocument()
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Opresc pentru azi' })
    )
    await waitFor(() => expect(fieldOperationsApi.stop).toHaveBeenCalledWith(7, 60))
  })

  it('oprită pentru azi: a doua zi „Încep lucrul” redeschide ziua, fără altă confirmare', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue({
      ...multiDay,
      open_session_started_at: null,
    })
    vi.mocked(fieldOperationsApi.start).mockResolvedValue(multiDay)
    renderPage()

    expect(await screen.findByText('Oprită pentru azi · gata 40%')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Opresc pentru azi' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Încep lucrul' }))
    await waitFor(() => expect(fieldOperationsApi.start).toHaveBeenCalledWith(7))
    expect(screen.getByRole('button', { name: 'Am terminat' })).toBeInTheDocument()
  })

  it('arată zilele de lucru și pe cea de verificat', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue(multiDay)
    vi.mocked(fieldOperationsApi.sessions).mockResolvedValue([
      {
        id: 1,
        field_operation_id: 7,
        started_at: '2026-11-02T05:30:00Z',
        ended_at: '2026-11-02T13:30:00Z',
        hours: 8,
        progress_percent: 40,
        auto_closed: false,
        needs_review: false,
      },
      {
        id: 2,
        field_operation_id: 7,
        started_at: '2026-11-03T05:00:00Z',
        ended_at: '2026-11-03T13:00:00Z',
        hours: 8,
        auto_closed: true,
        needs_review: true,
      },
    ])
    renderPage()

    const card = await screen.findByRole('region', { name: 'Zile de lucru' })
    expect(within(card).getByText('Zile de lucru (2)')).toBeInTheDocument()
    expect(within(card).getByText(/gata 40%/)).toBeInTheDocument()
    expect(within(card).getByText('De verificat')).toBeInTheDocument()
    // corectarea e a managerului
    expect(within(card).queryByRole('button', { name: /Corectează/ })).not.toBeInTheDocument()
  })
})

// T80: managerul vede pe lucrare zilele planificate în care prognoza trece de pragurile template-ului.
describe('FieldOperationDetailPage – vremea în zilele planificate', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('field_operations:read', 'field_operations:write', 'field_operations:execute')
    )
  })

  it('arată avertismentul de vreme cu zilele și motivele', async () => {
    vi.mocked(fieldOperationsApi.getById).mockResolvedValue(planned)
    vi.mocked(weatherApi.getWarnings).mockResolvedValue([
      { field_operation_id: 8, days: [] },
      {
        field_operation_id: 7,
        days: [
          {
            date: '2026-12-08',
            condition: 'Ploaie',
            icon: 'rain',
            reasons: ['Ploaie 12 mm (prag 10 mm)'],
          },
        ],
      },
    ])
    renderPage()

    const chip = await screen.findByText('Vreme nepotrivită')
    await userEvent.hover(chip)
    expect(await screen.findByText(/Ploaie 12 mm \(prag 10 mm\)/)).toBeInTheDocument()
  })
})
