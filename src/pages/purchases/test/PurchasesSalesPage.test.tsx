import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cropsApi } from '../../../api/crops.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { resourceApi, type Resource } from '../../../api/resource.api'
import { stockMovementsApi, type StockMovement } from '../../../api/stockMovement.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import { downloadCsv } from '../../reports/reportUtils'
import PurchasesSalesPage from '../PurchasesSalesPage'

vi.mock('../../../api/permissions.api')
vi.mock('../../../api/resource.api')
vi.mock('../../../api/stockMovement.api')
vi.mock('../../../api/crops.api')
vi.mock('../../reports/reportUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../reports/reportUtils')>()),
  downloadCsv: vi.fn(),
}))

const permissions = (...names: string[]): Permission[] =>
  names.map((name, index) => ({ id: index + 1, name, description: '' }))

const diesel = {
  id: 4,
  name: 'Motorină',
  category: 'fuel',
  unit: 'L',
  price_per_unit: 26,
  quantity: 1500,
  minimum_quantity: 0,
} as Resource
const urea = {
  id: 6,
  name: 'Uree',
  category: 'fertilizer',
  unit: 'kg',
  price_per_unit: 10,
  quantity: 100,
  minimum_quantity: 0,
} as Resource

const line = (patch: Partial<StockMovement>) =>
  ({
    id: 1,
    resource_id: 4,
    resource_name: 'Motorină',
    category: 'fuel',
    unit: 'L',
    movement_type: 'in',
    reason: 'purchase',
    reason_label: 'Achiziție',
    operation_date: '2026-03-10',
    quantity_delta: 500,
    resulting_quantity: 1500,
    unit_cost: 28,
    total_cost: 14000,
    previous_average_price: 25,
    resulting_average_price: 26,
    counterparty: 'Lukoil',
    document_number: 'FA-2',
    document_unit_price: 28,
    document_total: 14000,
    notes: '',
    actor_name: 'Mihai Manager',
    created_at: '2026-03-10T08:00:00Z',
    ...patch,
  }) as StockMovement

const summary = {
  count: 2,
  units: ['L', 'kg'],
  in_quantity: 600,
  out_quantity: 0,
  in_value: 15000,
  out_value: 0,
  document_total: 15000,
  document_count: 1,
  top_counterparty: 'Lukoil',
  top_counterparty_total: 15000,
}

// T52: achizițiile și vânzările, cu partenerii externi.
describe('PurchasesSalesPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('resources:read', 'resources:write')
    )
    vi.mocked(resourceApi.getAllResources).mockResolvedValue([diesel, urea])
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([])
    vi.mocked(stockMovementsApi.filterOptions).mockResolvedValue({
      counterparties: ['Lukoil', 'Petrom'],
      actors: [{ id: 2, name: 'Mihai Manager' }],
    })
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [
        line({ id: 2 }),
        line({
          id: 1,
          resource_id: 6,
          resource_name: 'Uree',
          unit: 'kg',
          quantity_delta: 100,
          document_unit_price: 10,
          document_total: 1000,
          previous_average_price: null,
          resulting_average_price: 10,
        }),
      ],
      total: 2,
      page: 1,
      page_size: 25,
    })
    vi.mocked(stockMovementsApi.summary).mockResolvedValue(summary)
    vi.mocked(stockMovementsApi.createBatch).mockResolvedValue([line({}), line({ id: 3 })])
  })

  it('achizițiile: cifrele, factura grupată și efectul asupra prețului mediu', async () => {
    renderWithProviders(<PurchasesSalesPage />, { route: '/purchases-sales?partner=Lukoil' })

    expect(
      await screen.findByRole('article', { name: 'Total cumpărat: 15.000,00 lei' })
    ).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Documente: 1' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Furnizor principal: Lukoil' })).toBeInTheDocument()
    expect(
      screen.getByText(/FA-2 · Lukoil · 10.03.2026 · 2 produse · 15.000,00 lei/)
    ).toBeInTheDocument()
    const dieselRow = screen.getByRole('link', { name: 'Motorină' }).closest('tr')!
    expect(within(dieselRow).getByText('25,00 → 26,00')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Uree' })).toHaveAttribute('href', '/resources/6')
    expect(stockMovementsApi.listPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'purchase', counterparty: 'Lukoil', page: 1 })
    )
    expect(stockMovementsApi.filterOptions).toHaveBeenCalledWith('purchase')
  })

  it('vânzările: costul la prețul mediu și marja, totaluri și pe rând', async () => {
    vi.mocked(stockMovementsApi.summary).mockResolvedValue({
      ...summary,
      document_total: 3100,
      out_value: 2600,
      in_value: 0,
    })
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [
        line({
          id: 9,
          reason: 'sale',
          reason_label: 'Vânzare',
          movement_type: 'out',
          quantity_delta: -100,
          unit_cost: 26,
          total_cost: 2600,
          document_unit_price: 31,
          document_total: 3100,
          counterparty: 'Agro Vecin',
          document_number: 'FV-7',
        }),
      ],
      total: 1,
      page: 1,
      page_size: 25,
    })
    renderWithProviders(<PurchasesSalesPage />, { route: '/purchases-sales?tab=sales' })

    expect(await screen.findByRole('article', { name: 'Marjă: 500,00 lei' })).toBeInTheDocument()
    expect(
      screen.getByRole('article', { name: 'Cost la prețul mediu: 2.600,00 lei' })
    ).toBeInTheDocument()
    expect(screen.getByText('16,1% din vânzări')).toBeInTheDocument()
    const row = (await screen.findByText('Agro Vecin')).closest('tr')!
    expect(within(row).getByText('500,00')).toBeInTheDocument()
    expect(within(row).getByText('16,1%')).toBeInTheDocument()
    expect(stockMovementsApi.listPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'sale' })
    )
  })

  it('exportul CSV ia toate rândurile filtrate', async () => {
    renderWithProviders(<PurchasesSalesPage />, { route: '/purchases-sales?from=2026-03-01' })

    await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }))
    await waitFor(() => expect(downloadCsv).toHaveBeenCalled())
    expect(stockMovementsApi.listPage).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'purchase', from: '2026-03-01', page: 1, page_size: 200 })
    )
    const [filename, headers, rows] = vi.mocked(downloadCsv).mock.calls[0]
    expect(filename).toMatch(/^achizitii-/)
    expect(headers).toContain('Preț mediu după')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual(expect.arrayContaining(['FA-2', 'Lukoil', 'Motorină', 500, 28, 14000]))
  })

  it('o factură cu două produse arată prețul mediu nou și se trimite într-o singură cerere', async () => {
    renderWithProviders(<PurchasesSalesPage />, { route: '/purchases-sales' })

    await userEvent.click(await screen.findByRole('button', { name: 'Achiziție nouă' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByRole('combobox', { name: 'Furnizor' }), 'Lukoil')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nr. document' }), 'FA-3')

    const first = within(dialog).getByLabelText('Linia 1')
    await userEvent.click(within(first).getByRole('combobox', { name: 'Resursă' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Motorină' }))
    await userEvent.type(within(first).getByRole('textbox', { name: 'Cantitate (L)' }), '500')
    await userEvent.type(within(first).getByRole('textbox', { name: /Preț cumpărare/ }), '30')
    // (1500 × 26 + 500 × 30) / 2000 = 27
    expect(within(first).getByText(/Prețul mediu devine 27,00 lei \/ L/)).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Adaugă produs' }))
    const second = within(dialog).getByLabelText('Linia 2')
    await userEvent.click(within(second).getByRole('combobox', { name: 'Resursă' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Uree' }))
    await userEvent.type(within(second).getByRole('textbox', { name: 'Cantitate (kg)' }), '100')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Înregistrează achiziția' }))
    expect(within(dialog).getByText('Linia 2: introdu prețul de cumpărare.')).toBeInTheDocument()
    await userEvent.type(within(second).getByRole('textbox', { name: /Preț cumpărare/ }), '12,5')
    expect(within(dialog).getByText('16.250,00 lei')).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Înregistrează achiziția' }))
    await waitFor(() =>
      expect(stockMovementsApi.createBatch).toHaveBeenCalledWith({
        reason: 'purchase',
        operation_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        counterparty: 'Lukoil',
        document_number: 'FA-3',
        lines: [
          { resource_id: 4, quantity: 500, unit_price: 30 },
          { resource_id: 6, quantity: 100, unit_price: 12.5 },
        ],
      })
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('vânzarea nu poate depăși stocul', async () => {
    renderWithProviders(<PurchasesSalesPage />, { route: '/purchases-sales?tab=sales' })

    await userEvent.click(await screen.findByRole('button', { name: 'Vânzare nouă' }))
    const dialog = await screen.findByRole('dialog')
    const first = within(dialog).getByLabelText('Linia 1')
    await userEvent.click(within(first).getByRole('combobox', { name: 'Resursă' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Uree' }))
    await userEvent.type(within(first).getByRole('textbox', { name: 'Cantitate (kg)' }), '150')
    await userEvent.type(within(first).getByRole('textbox', { name: /Preț vânzare/ }), '15')
    expect(within(first).getByText('Peste stoc')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Înregistrează vânzarea' })).toBeDisabled()

    const quantity = within(first).getByRole('textbox', { name: 'Cantitate (kg)' })
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '40')
    expect(
      within(first).getByText(/Cost la prețul mediu 400,00 lei · marjă 200,00 lei/)
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Înregistrează vânzarea' })).toBeEnabled()
  })

  it('fără drept de scriere nu se pot adăuga sau anula documente', async () => {
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(permissions('resources:read'))
    renderWithProviders(<PurchasesSalesPage />, { route: '/purchases-sales' })

    await screen.findByRole('link', { name: 'Motorină' })
    expect(screen.queryByRole('button', { name: 'Achiziție nouă' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Anulează/ })).not.toBeInTheDocument()
  })

  // T109: resetarea rămâne pe tabul Vânzări, dar golește filtrele
  it('vânzări fără rezultate: mesajul oferă resetarea, care păstrează tabul', async () => {
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 25,
    })
    renderWithProviders(<PurchasesSalesPage />, {
      route: '/purchases-sales?tab=sales&partner=Nimeni',
    })

    expect(
      await screen.findByText('Nimic nu corespunde căutării sau filtrelor.')
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Resetează căutarea' }))

    expect(await screen.findByText('Nicio vânzare încă.')).toBeInTheDocument()
    expect(stockMovementsApi.listPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'sale', counterparty: undefined })
    )
  })
})
