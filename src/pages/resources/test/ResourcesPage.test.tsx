import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosResponse } from 'axios'
import { Route, Routes } from 'react-router-dom'
import { cropsApi } from '../../../api/crops.api'
import { machineApi } from '../../../api/machine.api'
import { operatorApi } from '../../../api/operator.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { resourceApi, type Resource } from '../../../api/resource.api'
import { stockMovementsApi, type StockMovement } from '../../../api/stockMovement.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import ResourcesPage from '../ResourcesPage'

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
  notes: null,
  stock_value: 35,
  last_purchase_price: 7.4,
  in_progress_quantity: 2,
  has_movements: true,
} as Resource

const harvest = {
  id: 5,
  name: 'Recoltă grâu',
  category: 'harvest',
  unit: 't',
  price_per_unit: 0,
  quantity: 0,
  minimum_quantity: 0,
  notes: null,
  stock_value: 0,
  last_purchase_price: null,
  in_progress_quantity: 0,
  has_movements: false,
} as Resource

function permissions(...names: string[]): Permission[] {
  return names.map((name, index) => ({ id: index + 1, name, description: '' }))
}

const purchase = {
  id: 70,
  resource_id: 4,
  resource_name: 'Motorină',
  category: 'fuel',
  unit: 'L',
  movement_type: 'in',
  reason: 'purchase',
  reason_label: 'Achiziție',
  operation_date: '2026-11-20',
  quantity_delta: 40,
  resulting_quantity: 45,
  unit_cost: 7.2,
  total_cost: 288,
  counterparty: 'Petrom',
  document_number: 'FA-9',
  document_unit_price: 7.2,
  document_total: 288,
  notes: '',
  actor_name: 'Mihai Manager',
  created_at: '2026-11-20T08:00:00Z',
} as StockMovement

const consumption = {
  ...purchase,
  id: 71,
  movement_type: 'out',
  reason: 'consumption',
  reason_label: 'Consum',
  quantity_delta: -10,
  counterparty: '',
  document_number: '',
  document_unit_price: null,
  document_total: null,
  field_operation_id: 12,
  field_operation_label: 'Arat - Sola 1',
  operator_name: 'Ion',
  machine_name: 'John Deere',
  actor_name: null,
} as StockMovement

function renderPage(route = '/resources') {
  return renderWithProviders(
    <Routes>
      <Route path="/resources" element={<ResourcesPage />} />
      <Route path="/resources/:id" element={<div>Pagina resursei</div>} />
    </Routes>,
    { route }
  )
}

// T53: pagina Stocuri – cifrele de sus, stocul de acum și jurnalul de magazie.
describe('ResourcesPage – Stocuri', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('resources:read', 'resources:write', 'operators:read', 'machines:read')
    )
    vi.mocked(resourceApi.getResourcesPage).mockResolvedValue({
      items: [diesel, harvest],
      total: 2,
      page: 1,
      page_size: 25,
    })
    vi.mocked(resourceApi.getAllResources).mockResolvedValue([diesel, harvest])
    vi.mocked(resourceApi.getStockSummary).mockResolvedValue({
      total_value: 125000.5,
      below_minimum_count: 3,
      in_progress_value: 140,
      month_purchases: 2880,
    })
    vi.mocked(resourceApi.getResourceCategoryCounts).mockResolvedValue({
      total: 2,
      by_category: [
        { category: 'fuel', count: 1 },
        { category: 'harvest', count: 1 },
      ],
    })
    vi.mocked(resourceApi.createResource).mockResolvedValue({ ...diesel, id: 9, name: 'Benzină' })
    vi.mocked(resourceApi.updateResource).mockResolvedValue(diesel)
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue([])
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([])
    vi.mocked(cropsApi.getCropVarieties).mockResolvedValue([])
    vi.mocked(operatorApi.getAllOperators).mockResolvedValue([])
    vi.mocked(machineApi.getAllMachines).mockResolvedValue([])
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [purchase, consumption],
      total: 2,
      page: 1,
      page_size: 25,
    })
    vi.mocked(stockMovementsApi.summary).mockResolvedValue({
      count: 2,
      units: ['L'],
      in_quantity: 40,
      out_quantity: 10,
      in_value: 288,
      out_value: 72,
      document_total: 288,
      document_count: 1,
      top_counterparty: 'Petrom',
      top_counterparty_total: 288,
    })
    vi.mocked(stockMovementsApi.create).mockResolvedValue({ id: 1 } as StockMovement)
    vi.mocked(stockMovementsApi.reverse).mockResolvedValue({ id: 73 } as StockMovement)
  })

  it('arată cifrele de sus și stocul fiecărei resurse', async () => {
    renderPage()

    expect(await screen.findByText('125.000,50 lei')).toBeInTheDocument()
    expect(screen.getByText('2.880,00 lei')).toBeInTheDocument()
    expect(screen.getByText('140,00 lei')).toBeInTheDocument()
    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    expect(within(dieselRow).getByText('5 L')).toBeInTheDocument()
    expect(within(dieselRow).getByText('Sub minim')).toBeInTheDocument()
    expect(within(dieselRow).getByText('7,00')).toBeInTheDocument()
    // ultima achiziție, mai scumpă decât prețul mediu
    expect(within(dieselRow).getByText('7,40')).toBeInTheDocument()
    expect(within(dieselRow).getByLabelText('mai scump')).toBeInTheDocument()
    expect(within(dieselRow).getByText('35,00 lei')).toBeInTheDocument()
    expect(within(dieselRow).getByText('2 L')).toBeInTheDocument()
    const harvestRow = screen.getByText('Recoltă grâu').closest('tr')!
    expect(within(harvestRow).getByText('Epuizat')).toBeInTheDocument()
  })

  it('cifra „Sub minim” și comutatorul filtrează lista în API', async () => {
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Arată resursele sub minim' }))
    await waitFor(() =>
      expect(resourceApi.getResourcesPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ below_minimum: true, page: 1 })
      )
    )
    const toggle = screen.getByRole('switch', { name: 'Doar sub minim' })
    expect(toggle).toBeChecked()
    await userEvent.click(toggle)
    await waitFor(() =>
      expect(resourceApi.getResourcesPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ below_minimum: undefined })
      )
    )
  })

  it('rândul duce la pagina resursei', async () => {
    renderPage()

    await userEvent.click(await screen.findByText('Motorină'))
    expect(await screen.findByText('Pagina resursei')).toBeInTheDocument()
  })

  it('achiziția rapidă arată prețul mediu nou și se salvează fără să deschidă resursa', async () => {
    renderPage()

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    await userEvent.click(within(dieselRow).getByRole('button', { name: 'Achiziție rapidă' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('button', { name: 'Vânzare' })).not.toBeInTheDocument()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Cantitate (L)' }), '50')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    expect(within(dialog).getByText(/Introdu prețul de cumpărare/)).toBeInTheDocument()
    // (5 × 7 + 50 × 8,1) / 55 = 8
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Preț de cumpărare/ }), '8,1')
    expect(within(dialog).getByText('Preț mediu după achiziție: 8,00 lei / L')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Furnizor' }), 'Petrom')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nr. document' }), 'FA-12')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(stockMovementsApi.create).toHaveBeenCalledWith({
        resource_id: 4,
        reason: 'purchase',
        quantity: 50,
        unit_price: 8.1,
        operation_date: undefined,
        counterparty: 'Petrom',
        document_number: 'FA-12',
        field_crop_id: null,
        notes: '',
      })
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByText('Pagina resursei')).not.toBeInTheDocument()
  })

  it('inventarul e singura corecție din meniu; editarea nu atinge stocul', async () => {
    renderPage()

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    await userEvent.click(
      within(dieselRow).getByRole('button', { name: 'Mai multe pentru Motorină' })
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Inventar' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nivel numărat (L)' }), '4')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(stockMovementsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'inventory', quantity: 4, unit_price: null })
      )
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(
      within(dieselRow).getByRole('button', { name: 'Mai multe pentru Motorină' })
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Editează' }))
    const edit = await screen.findByRole('dialog')
    expect(within(edit).queryByRole('textbox', { name: 'Cantitate' })).not.toBeInTheDocument()
    expect(within(edit).getByText(/preț mediu: 7,00 lei \/ L/)).toBeInTheDocument()
    const minimum = within(edit).getByRole('textbox', { name: /Cantitate minimă/ })
    await userEvent.clear(minimum)
    await userEvent.type(minimum, '3')
    await userEvent.click(within(edit).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(resourceApi.updateResource).toHaveBeenCalledWith('4', {
        name: 'Motorină',
        category: 'fuel',
        unit: 'L',
        minimum_quantity: 3,
        notes: null,
        crop_variety_id: null,
        pre_harvest_days: null,
      })
    )
  })

  it('unitatea și categoria sunt blocate după prima mișcare și rămân libere fără mișcări (T137)', async () => {
    vi.mocked(resourceApi.getResourcesPage).mockResolvedValue({
      items: [{ ...diesel, name: 'Porumb hibrid', category: 'seed', unit: 'sac' }, harvest],
      total: 2,
      page: 1,
      page_size: 25,
    })
    renderPage()
    const openEdit = async (name: string) => {
      const row = (await screen.findByText(name)).closest('tr')!
      await userEvent.click(within(row).getByRole('button', { name: `Mai multe pentru ${name}` }))
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Editează' }))
      return screen.findByRole('dialog')
    }

    let edit = await openEdit('Porumb hibrid')
    expect(within(edit).getByRole('combobox', { name: /Unitate/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(within(edit).getByRole('combobox', { name: /Categorie/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(within(edit).getByText(/nu se mai pot schimba/)).toBeInTheDocument()
    // unitatea veche, din afara listei, se păstrează la salvare
    await userEvent.click(within(edit).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(resourceApi.updateResource).toHaveBeenCalledWith(
        '4',
        expect.objectContaining({ unit: 'sac', category: 'seed' })
      )
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    edit = await openEdit('Recoltă grâu')
    expect(within(edit).getByRole('combobox', { name: /Unitate/ })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(within(edit).queryByText(/nu se mai pot schimba/)).not.toBeInTheDocument()
  })

  // T50: resursa se creează fără preț și fără cantitate; după salvare se deschide prima achiziție.
  it('creează resursa fără preț și stoc, apoi deschide achiziția', async () => {
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Resursă nouă' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('textbox', { name: /Preț/ })).not.toBeInTheDocument()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nume' }), 'Benzină')
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Categorie/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Combustibil' }))
    // unitatea obișnuită a categoriei se completează singură
    expect(within(dialog).getByRole('combobox', { name: /Unitate/ })).toHaveTextContent('L (litri)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Creează' }))

    await waitFor(() =>
      expect(resourceApi.createResource).toHaveBeenCalledWith({
        name: 'Benzină',
        category: 'fuel',
        unit: 'L',
        minimum_quantity: 0,
        notes: null,
        crop_variety_id: null,
        pre_harvest_days: null,
      })
    )
    const movement = await screen.findByRole('dialog', { name: /Benzină/ })
    expect(within(movement).getByText('Achiziție')).toBeInTheDocument()
    expect(within(movement).getByRole('textbox', { name: /Preț de cumpărare/ })).toBeInTheDocument()
  })

  // T143: numele altei resurse e refuzat, cu mesajul lângă câmp; formularul rămâne deschis.
  it('arată lângă nume că e deja folosit', async () => {
    const message = 'Există deja o resursă cu numele „motorină”.'
    vi.mocked(resourceApi.createResource).mockRejectedValue(
      new AxiosError('Request failed', '409', undefined, null, {
        status: 409,
        data: { error: message, field: 'name' },
      } as AxiosResponse)
    )
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Resursă nouă' }))
    const dialog = screen.getByRole('dialog')
    const name = within(dialog).getByRole('textbox', { name: 'Nume' })
    await userEvent.type(name, 'motorină')
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Categorie/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Combustibil' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Creează' }))

    expect(await within(dialog).findByText(message)).toBeInTheDocument()
    expect(name).toBeInvalid()
  })

  // T49: categoria propune unitatea, fără să o suprascrie pe cea aleasă de mână.
  it('categoria propune unitatea, fără să o suprascrie pe cea aleasă de mână', async () => {
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Resursă nouă' }))
    const dialog = screen.getByRole('dialog')
    const category = within(dialog).getByRole('combobox', { name: /Categorie/ })
    const unit = within(dialog).getByRole('combobox', { name: /Unitate/ })

    await userEvent.click(category)
    await userEvent.click(await screen.findByRole('option', { name: 'Semințe' }))
    expect(unit).toHaveTextContent('kg')
    await userEvent.click(unit)
    await userEvent.click(await screen.findByRole('option', { name: 'buc (bucăți)' }))
    await userEvent.click(category)
    await userEvent.click(await screen.findByRole('option', { name: 'Fertilizant' }))
    expect(unit).toHaveTextContent('buc')
  })

  it('jurnalul citește filtrele din URL, arată legăturile și totalurile, iar achiziția se anulează', async () => {
    renderPage('/resources?tab=movements&reason=purchase&from=2026-11-01&to=2026-11-30&operator=7')

    const purchaseRow = (await screen.findByText(/Petrom · FA-9/)).closest('tr')!
    expect(stockMovementsApi.listPage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reason: 'purchase',
        from: '2026-11-01',
        to: '2026-11-30',
        operator_id: 7,
        page: 1,
        page_size: 25,
      })
    )
    expect(stockMovementsApi.summary).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'purchase', operator_id: 7 })
    )
    expect(within(purchaseRow).getByText('Mihai Manager')).toBeInTheDocument()
    expect(within(purchaseRow).getByText('+40 L')).toBeInTheDocument()

    const consumptionRow = screen.getByRole('link', { name: 'Arat - Sola 1' }).closest('tr')!
    expect(screen.getByRole('link', { name: 'Arat - Sola 1' })).toHaveAttribute(
      'href',
      '/field-operations/12'
    )
    expect(within(consumptionRow).getByText('Ion')).toBeInTheDocument()
    expect(within(consumptionRow).getByText('Utilaj: John Deere')).toBeInTheDocument()
    expect(within(consumptionRow).getByText('Sistem')).toBeInTheDocument()

    const totals = screen.getByLabelText('Totaluri')
    expect(within(totals).getByText('40 L · 288,00 lei')).toBeInTheDocument()
    expect(within(totals).getByText('10 L · 72,00 lei')).toBeInTheDocument()

    await userEvent.click(within(purchaseRow).getByRole('button', { name: 'Anulează achiziția' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Anulează mișcarea' }))
    await waitFor(() => expect(stockMovementsApi.reverse).toHaveBeenCalledWith(70, undefined))
  })

  it('o scurtătură de perioadă se aplică filtrului', async () => {
    renderPage('/resources?tab=movements')

    await screen.findByText(/Petrom · FA-9/)
    await userEvent.click(screen.getByRole('button', { name: 'Luna aceasta' }))
    const today = new Date()
    const first = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
    await waitFor(() =>
      expect(stockMovementsApi.listPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ from: first })
      )
    )
  })
})
