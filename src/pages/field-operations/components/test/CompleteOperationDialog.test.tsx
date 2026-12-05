import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  fieldOperationsApi,
  type ConsumptionEstimate,
  type FieldOperation,
} from '../../../../api/fieldOperation.api'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import CompleteOperationDialog from '../CompleteOperationDialog'

vi.mock('../../../../api/fieldOperation.api')

const operation = {
  id: 7,
  status: 'in_progress',
  operation_type_name: 'Fertilizare',
  field_name: 'Lot Nord',
  operation_template_id: 3,
  area_planned_ha: 10,
  machine_id: 2,
} as FieldOperation

// Estimarea vine de la server; testul verifică doar că dialogul o afișează și trimite corecțiile.
function estimateFor(area: number): ConsumptionEstimate {
  return {
    area_ha: area,
    items: [
      {
        resource_id: 1,
        resource_name: 'Uree',
        category: 'fertilizer',
        unit: 'kg',
        quantity_per_unit: 2,
        quantity: area * 2,
      },
      {
        resource_id: 2,
        resource_name: 'Semințe',
        category: 'seed',
        unit: 'kg',
        quantity_per_unit: 25,
        quantity: area * 25,
      },
    ],
  }
}

// Dialogul MUI cu tastare reală e lent în jsdom când rulează toată suita; 5 s nu ajung mereu.
describe('CompleteOperationDialog', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(fieldOperationsApi.getConsumptionEstimate).mockImplementation(async (_id, area) =>
      estimateFor(area ?? 10)
    )
    vi.mocked(fieldOperationsApi.complete).mockResolvedValue({ operation, movements: [] })
  })

  it('afișează estimarea serverului și lasă calculul în backend', async () => {
    renderWithProviders(<CompleteOperationDialog open operation={operation} onClose={vi.fn()} />)

    const urea = await screen.findByLabelText('Cantitate consumată Uree')
    expect(urea).toHaveValue('20')
    expect(screen.getAllByText('estimare')).toHaveLength(2)
    expect(fieldOperationsApi.getConsumptionEstimate).toHaveBeenCalledWith(7, 10)

    await userEvent.click(screen.getByRole('button', { name: 'Finalizează lucrarea' }))
    await waitFor(() => expect(fieldOperationsApi.complete).toHaveBeenCalled())
    expect(vi.mocked(fieldOperationsApi.complete).mock.calls[0][1]).toEqual({
      area_completed_ha: 10,
      notes: '',
      resources: [],
      consume_from_template: true,
    })
  })

  it('cere o estimare nouă la schimbarea suprafeței și trimite corecțiile', async () => {
    renderWithProviders(<CompleteOperationDialog open operation={operation} onClose={vi.fn()} />)
    await screen.findByLabelText('Cantitate consumată Uree')

    const area = screen.getByLabelText('Suprafață realizată (ha)')
    await userEvent.clear(area)
    await userEvent.type(area, '4')
    await waitFor(() => expect(screen.getByLabelText('Cantitate consumată Uree')).toHaveValue('8'))
    expect(fieldOperationsApi.getConsumptionEstimate).toHaveBeenLastCalledWith(7, 4)

    const urea = screen.getByLabelText('Cantitate consumată Uree')
    await userEvent.clear(urea)
    await userEvent.type(urea, '9,5')
    expect(screen.getByText('estimare: 8')).toBeInTheDocument()

    // combustibilul nu se mai introduce: vine din alimentări (T62)
    expect(screen.queryByLabelText(/Combustibil consumat/)).not.toBeInTheDocument()
    expect(screen.getByText(/vine din alimentările utilajului/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Finalizează lucrarea' }))
    await waitFor(() => expect(fieldOperationsApi.complete).toHaveBeenCalled())
    expect(vi.mocked(fieldOperationsApi.complete).mock.calls[0][1]).toMatchObject({
      area_completed_ha: 4,
      resources: [{ resource_id: 1, quantity: 9.5 }],
      consume_from_template: true,
    })
  })

  it('trimite doar orele corectate ale echipajelor de sprijin', async () => {
    const harvest = {
      ...operation,
      worked_hours: 14.5,
      support_crews: [
        { id: 50, role: 'transport', machine_id: 4, machine_name: 'Fendt' },
        { id: 51, role: 'supply', operator_id: 9, operator_name: 'Mihai' },
      ],
    } as FieldOperation
    renderWithProviders(<CompleteOperationDialog open operation={harvest} onClose={vi.fn()} />)
    await screen.findByLabelText('Cantitate consumată Uree')

    // orele de mașină nu se mai tastează (T61); doar echipajul cu utilaj are ore de corectat
    expect(screen.queryByLabelText('Ore de mașină')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Ore Fendt')).toHaveAttribute('placeholder', '14.5')
    expect(screen.getByRole('region', { name: 'Orele echipajelor de sprijin' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ore Fendt'), '6,5')
    expect(screen.queryByLabelText('Ore utilaj')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Finalizează lucrarea' }))
    await waitFor(() => expect(fieldOperationsApi.complete).toHaveBeenCalled())
    expect(vi.mocked(fieldOperationsApi.complete).mock.calls[0][1]).toMatchObject({
      crew_hours: [{ crew_id: 50, machine_hours: 6.5 }],
    })
  })
})
