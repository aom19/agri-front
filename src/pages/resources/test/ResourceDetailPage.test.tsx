import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { cropsApi, type FieldCrop } from '../../../api/crops.api'
import { machineApi } from '../../../api/machine.api'
import { operatorApi } from '../../../api/operator.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { resourceApi, type Resource } from '../../../api/resource.api'
import { stockMovementsApi, type StockMovement } from '../../../api/stockMovement.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import ResourceDetailPage from '../ResourceDetailPage'

vi.mock('../../../api/permissions.api')
vi.mock('../../../api/resource.api')
vi.mock('../../../api/stockMovement.api')
vi.mock('../../../api/crops.api')
vi.mock('../../../api/operator.api')
vi.mock('../../../api/machine.api')

const diesel = {
  id: 4,
  name: 'Motorină',
  category: 'fuel',
  unit: 'L',
  price_per_unit: 7,
  quantity: 5,
  minimum_quantity: 10,
  notes: 'rezervorul mare',
  stock_value: 35,
  last_purchase_price: 6.8,
  in_progress_quantity: 0,
} as Resource

const permissions = (...names: string[]): Permission[] =>
  names.map((name, index) => ({ id: index + 1, name, description: '' }))

function renderPage(route = '/resources/4') {
  return renderWithProviders(
    <Routes>
      <Route path="/resources/:id" element={<ResourceDetailPage />} />
    </Routes>,
    { route }
  )
}

// T51: pagina resursei – cifrele stocului, evoluția și mișcările ei.
describe('ResourceDetailPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('resources:read', 'resources:write')
    )
    vi.mocked(resourceApi.getResourceById).mockResolvedValue(diesel)
    vi.mocked(resourceApi.getAllResources).mockResolvedValue([diesel])
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue([])
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([])
    vi.mocked(operatorApi.getAllOperators).mockResolvedValue([])
    vi.mocked(machineApi.getAllMachines).mockResolvedValue([])
    vi.mocked(stockMovementsApi.history).mockResolvedValue({
      opening: {
        at: '2026-02-20T08:00:00Z',
        operation_date: '2026-02-20',
        reason: 'purchase',
        quantity_delta: 10,
        quantity: 10,
        average_price: 7,
      },
      points: [
        {
          at: '2026-03-12T08:00:00Z',
          operation_date: '2026-03-12',
          reason: 'consumption',
          quantity_delta: -5,
          quantity: 5,
          average_price: 7,
        },
      ],
      truncated: false,
    })
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 25,
    })
    vi.mocked(stockMovementsApi.summary).mockResolvedValue({
      count: 0,
      units: [],
      in_quantity: 0,
      out_quantity: 0,
      in_value: 0,
      out_value: 0,
      document_total: 0,
      document_count: 0,
      top_counterparty: '',
      top_counterparty_total: 0,
    })
    vi.mocked(stockMovementsApi.create).mockResolvedValue({ id: 1 } as StockMovement)
  })

  it('arată cifrele stocului și evoluția în perioada din URL', async () => {
    renderPage('/resources/4?from=2026-03-01&to=2026-03-31')

    expect(await screen.findByRole('heading', { name: 'Motorină' })).toBeInTheDocument()
    expect(screen.getByText('Sub minim')).toBeInTheDocument()
    expect(screen.getByText('10 L')).toBeInTheDocument()
    expect(screen.getByText('7,00')).toBeInTheDocument()
    expect(screen.getByText('6,80')).toBeInTheDocument()
    expect(screen.getByLabelText('mai ieftin')).toBeInTheDocument()
    expect(screen.getByText('35,00 lei')).toBeInTheDocument()
    expect(await screen.findByText('Stocul în timp')).toBeInTheDocument()
    expect(stockMovementsApi.history).toHaveBeenCalledWith(4, '2026-03-01', '2026-03-31')
  })

  it('tabul Mișcări arată jurnalul resursei, fără filtrul de resurse', async () => {
    renderPage('/resources/4?tab=movements')

    await waitFor(() =>
      expect(stockMovementsApi.listPage).toHaveBeenCalledWith(
        expect.objectContaining({ resource_id: 4, resource_ids: undefined, page: 1 })
      )
    )
    expect(await screen.findByText('Nu există mișcări pentru filtrele alese.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Resurse' })).not.toBeInTheDocument()
  })

  it('mișcarea nouă: vânzarea arată marja, consumul nu are preț, ieșirea peste stoc e blocată', async () => {
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Mișcare nouă' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vânzare' }))
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Cantitate (L)' }), '2')
    expect(within(dialog).getByText('Cost la prețul mediu: 14,00 lei')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Preț de vânzare/ }), '10')
    expect(
      within(dialog).getByText(
        /Vânzare: 20,00 lei · cost la prețul mediu: 14,00 lei · marjă: 6,00 lei/
      )
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Client' })).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Consum' }))
    expect(within(dialog).queryByRole('textbox', { name: /Preț/ })).not.toBeInTheDocument()
    const quantity = within(dialog).getByRole('textbox', { name: 'Cantitate (L)' })
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '7')
    expect(within(dialog).getAllByText(/Ieșirea depășește stocul curent/).length).toBeGreaterThan(0)
    expect(within(dialog).getByRole('button', { name: 'Salvează' })).toBeDisabled()

    await userEvent.clear(quantity)
    await userEvent.type(quantity, '2')
    expect(within(dialog).getByText(/stocul scade sub pragul minim/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(stockMovementsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'consumption', quantity: 2, unit_price: null })
      )
    )
  })

  it('recolta se poate lega de o cultură închisă', async () => {
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue([
      {
        id: 31,
        field_name: 'Tarla Mica',
        crop_name: 'Grâu',
        season_name: 'Sezon 2025/2026',
        status: 'closed',
        closed_at: '2026-07-10',
      } as FieldCrop,
    ])
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Mișcare nouă' }))
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).queryByRole('combobox', { name: /Cultură pe teren/ })
    ).not.toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Recoltă' }))
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Cultură pe teren/ }))
    expect(
      await screen.findByRole('option', { name: 'Grâu · Tarla Mica · Sezon 2025/2026' })
    ).toBeInTheDocument()
  })

  it('fără drept de scriere nu are butoanele de mișcare și editare', async () => {
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(permissions('resources:read'))
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Motorină' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mișcare nouă' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editează' })).not.toBeInTheDocument()
  })

  it('o resursă inexistentă arată eroarea și drumul înapoi', async () => {
    vi.mocked(resourceApi.getResourceById).mockRejectedValue(new Error('404'))
    renderPage('/resources/999')

    expect(await screen.findByText(/Resursa nu există/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Înapoi la stocuri' })).toHaveAttribute(
      'href',
      '/resources'
    )
  })
})
