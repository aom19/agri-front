import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  fieldOperationsApi,
  type ConsumptionEstimate,
  type FieldOperation,
} from '../../../../api/fieldOperation.api'
import { useHasPermission } from '../../../../hooks/usePermissions'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import CompleteOperationDialog from '../CompleteOperationDialog'

vi.mock('../../../../api/fieldOperation.api')
vi.mock('../../../../hooks/usePermissions', () => ({ useHasPermission: vi.fn() }))

const operation = {
  id: 7,
  status: 'in_progress',
  operation_type_name: 'Fertilizare',
  field_name: 'Lot Nord',
  operation_template_id: 3,
  area_planned_ha: 10,
  machine_id: 2,
  worked_hours: 14.5,
  support_crews: [
    { id: 50, role: 'transport', machine_id: 4, machine_name: 'Fendt' },
    { id: 51, role: 'supply', operator_id: 9, operator_name: 'Mihai' },
  ],
} as FieldOperation

// Estimarea vine de la server, pe suprafața planificată.
const estimate: ConsumptionEstimate = {
  area_ha: 10,
  items: [
    {
      resource_id: 1,
      resource_name: 'Uree',
      category: 'fertilizer',
      unit: 'kg',
      quantity_per_unit: 2,
      quantity: 20,
    },
    {
      resource_id: 2,
      resource_name: 'Semințe',
      category: 'seed',
      unit: 'kg',
      quantity_per_unit: 25,
      quantity: 250,
    },
  ],
}

function allow(...permissions: string[]) {
  vi.mocked(useHasPermission).mockImplementation((name) => permissions.includes(name))
}

// Dialogul MUI cu tastare reală e lent în jsdom când rulează toată suita; 5 s nu ajung mereu.
describe('CompleteOperationDialog', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(fieldOperationsApi.getConsumptionEstimate).mockResolvedValue(estimate)
    vi.mocked(fieldOperationsApi.complete).mockResolvedValue({ operation, movements: [] })
  })

  it('operatorul finalizează dintr-o apăsare, cu observații opționale', async () => {
    allow('field_operations:execute')
    renderWithProviders(<CompleteOperationDialog open operation={operation} onClose={vi.fn()} />)

    expect(screen.getByText('14 h 30 min lucrate · 10 ha')).toBeInTheDocument()
    expect(fieldOperationsApi.getConsumptionEstimate).toHaveBeenCalledWith(7, null)
    // nimic de tastat: fără suprafață, ore sau combustibil; orele de sprijin doar la manager
    expect(screen.queryByLabelText(/Suprafață/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Combustibil/)).not.toBeInTheDocument()
    expect(screen.queryByText('Orele utilajelor de sprijin')).not.toBeInTheDocument()

    // lista resurselor e restrânsă și, fără drept pe stocuri, doar de citit
    await userEvent.click(await screen.findByRole('button', { name: /Se scad din stoc 2 resurse/ }))
    expect(screen.getByText('20 kg')).toBeInTheDocument()
    expect(screen.queryByLabelText('Cantitate consumată Uree')).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Observații (opțional)'), 'Gata')
    await userEvent.click(screen.getByRole('button', { name: 'Finalizează lucrarea' }))
    await waitFor(() => expect(fieldOperationsApi.complete).toHaveBeenCalled())
    expect(vi.mocked(fieldOperationsApi.complete).mock.calls[0][1]).toEqual({ notes: 'Gata' })
  })

  it('managerul ajustează resursele și orele utilajelor de sprijin', async () => {
    allow('field_operations:write', 'resources:write')
    renderWithProviders(<CompleteOperationDialog open operation={operation} onClose={vi.fn()} />)

    await userEvent.click(await screen.findByRole('button', { name: /Se scad din stoc 2 resurse/ }))
    const urea = screen.getByLabelText('Cantitate consumată Uree')
    expect(urea).toHaveValue('20')
    await userEvent.clear(urea)
    await userEvent.type(urea, '17,5')
    expect(screen.getByText('normă: 20')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Orele utilajelor de sprijin' }))
    expect(screen.getByLabelText('Ore Fendt')).toHaveAttribute('placeholder', '14.5')
    expect(screen.queryByLabelText('Ore Mihai')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ore Fendt'), '6,5')

    await userEvent.click(screen.getByRole('button', { name: 'Finalizează lucrarea' }))
    await waitFor(() => expect(fieldOperationsApi.complete).toHaveBeenCalled())
    expect(vi.mocked(fieldOperationsApi.complete).mock.calls[0][1]).toEqual({
      notes: '',
      consume_from_template: true,
      resources: [{ resource_id: 1, quantity: 17.5 }],
      crew_hours: [{ crew_id: 50, machine_hours: 6.5 }],
    })
  })

  it('cu drept pe stocuri, poate finaliza fără să scadă nimic', async () => {
    allow('resources:write')
    renderWithProviders(<CompleteOperationDialog open operation={operation} onClose={vi.fn()} />)

    await userEvent.click(await screen.findByRole('button', { name: /Se scad din stoc 2 resurse/ }))
    await userEvent.click(screen.getByLabelText('Scade din stoc resursele consumate'))
    expect(screen.getByRole('button', { name: 'Nu se scade nimic din stoc' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Finalizează lucrarea' }))
    await waitFor(() => expect(fieldOperationsApi.complete).toHaveBeenCalled())
    expect(vi.mocked(fieldOperationsApi.complete).mock.calls[0][1]).toEqual({
      notes: '',
      consume_from_template: false,
      resources: [],
    })
  })
})
