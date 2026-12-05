import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cropsApi, type FieldCrop } from '../../../api/crops.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { resourceApi, type Resource } from '../../../api/resource.api'
import { stockMovementsApi, type StockMovement } from '../../../api/stockMovement.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import ResourcesPage from '../ResourcesPage'

vi.mock('../../../api/permissions.api')
vi.mock('../../../api/resource.api')
vi.mock('../../../api/stockMovement.api')
vi.mock('../../../api/crops.api')

const diesel = {
  id: 4,
  name: 'Motorină',
  category: 'fuel',
  unit: 'L',
  price_per_unit: 7,
  quantity: 5,
  minimum_quantity: 10,
  notes: null,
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
} as Resource

function permissions(...names: string[]): Permission[] {
  return names.map((name, index) => ({ id: index + 1, name, description: '' }))
}

// T12: stocul face parte din resursă, deci resursele și stocurile sunt pe aceeași pagină.
describe('ResourcesPage – resurse cu stoc', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      permissions('resources:read', 'resources:write')
    )
    vi.mocked(resourceApi.getResourcesPage).mockResolvedValue({
      items: [diesel, harvest],
      total: 2,
      page: 1,
      page_size: 25,
    })
    vi.mocked(resourceApi.getResourceCategoryCounts).mockResolvedValue({
      total: 2,
      by_category: [
        { category: 'fuel', count: 1 },
        { category: 'harvest', count: 1 },
      ],
    })
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue([])
    vi.mocked(resourceApi.createResource).mockResolvedValue(diesel)
    vi.mocked(resourceApi.updateResource).mockResolvedValue(diesel)
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 10,
    })
    vi.mocked(stockMovementsApi.create).mockResolvedValue({ id: 1 } as StockMovement)
  })

  it('arată stocul fiecărei resurse; fără prag minim, stocul nu e redus', async () => {
    renderWithProviders(<ResourcesPage />)

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    expect(within(dieselRow).getByText('5 L')).toBeInTheDocument()
    expect(within(dieselRow).getByText('Combustibil')).toBeInTheDocument()
    expect(within(dieselRow).getByText('Stoc redus')).toBeInTheDocument()
    const harvestRow = screen.getByText('Recoltă grâu').closest('tr')!
    expect(within(harvestRow).getByText('În limite')).toBeInTheDocument()
    expect(within(harvestRow).getByText('Recoltă')).toBeInTheDocument()
  })

  // T50: resursa se creează fără preț și fără cantitate; după salvare se deschide fereastra de
  // mișcări, pe „Achiziție”.
  it('creează resursa fără preț și stoc, apoi deschide achiziția', async () => {
    renderWithProviders(<ResourcesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Resursă nouă' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('textbox', { name: /Preț/ })).not.toBeInTheDocument()
    expect(
      within(dialog).queryByRole('textbox', { name: /Cantitate inițială/ })
    ).not.toBeInTheDocument()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nume' }), 'Benzină')
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Categorie/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Combustibil' }))
    // unitatea obișnuită a categoriei se completează singură
    expect(within(dialog).getByRole('combobox', { name: /Unitate/ })).toHaveTextContent('L (litri)')
    const minimum = within(dialog).getByRole('textbox', { name: /Cantitate minimă/ })
    await userEvent.clear(minimum)
    await userEvent.type(minimum, '30')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Creează' }))

    await waitFor(() =>
      expect(resourceApi.createResource).toHaveBeenCalledWith({
        name: 'Benzină',
        category: 'fuel',
        unit: 'L',
        minimum_quantity: 30,
        notes: null,
      })
    )
    const movements = await screen.findByRole('dialog', { name: /Mișcări de stoc/ })
    expect(within(movements).getByRole('button', { name: 'Achiziție' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  })

  // T49: fără „tipuri”, categoria vine din lista fixă și propune unitatea; o unitate aleasă de
  // mână rămâne la schimbarea categoriei.
  it('categoria propune unitatea, fără să o suprascrie pe cea aleasă de mână', async () => {
    renderWithProviders(<ResourcesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Resursă nouă' }))
    const dialog = screen.getByRole('dialog')
    const category = within(dialog).getByRole('combobox', { name: /Categorie/ })
    const unit = within(dialog).getByRole('combobox', { name: /Unitate/ })

    await userEvent.click(category)
    await userEvent.click(await screen.findByRole('option', { name: 'Semințe' }))
    expect(unit).toHaveTextContent('kg')
    await userEvent.click(category)
    await userEvent.click(await screen.findByRole('option', { name: 'Apă' }))
    expect(unit).toHaveTextContent('m³')

    await userEvent.click(unit)
    await userEvent.click(await screen.findByRole('option', { name: 'buc (bucăți)' }))
    await userEvent.click(category)
    await userEvent.click(await screen.findByRole('option', { name: 'Altele' }))
    await userEvent.click(category)
    await userEvent.click(await screen.findByRole('option', { name: 'Fertilizant' }))
    expect(unit).toHaveTextContent('kg')
  })

  it('la editare cantitatea și prețul nu se modifică și nu se trimit', async () => {
    renderWithProviders(<ResourcesPage />)

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    expect(within(dieselRow).getByText('7,00 lei / L')).toBeInTheDocument()
    await userEvent.click(within(dieselRow).getByRole('button', { name: 'Editează resursa' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('textbox', { name: 'Cantitate' })).not.toBeInTheDocument()
    expect(within(dialog).getByText(/preț mediu: 7,00 lei \/ L/)).toBeInTheDocument()
    const minimum = within(dialog).getByRole('textbox', { name: /Cantitate minimă/ })
    await userEvent.clear(minimum)
    await userEvent.type(minimum, '3')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))

    await waitFor(() =>
      expect(resourceApi.updateResource).toHaveBeenCalledWith('4', {
        name: 'Motorină',
        category: 'fuel',
        unit: 'L',
        minimum_quantity: 3,
        notes: null,
      })
    )
  })

  it('mișcările de stoc se înregistrează pe resursă', async () => {
    renderWithProviders(<ResourcesPage />)

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    await userEvent.click(within(dieselRow).getByRole('button', { name: 'Mișcări de stoc' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Stoc curent: 5 L/)).toBeInTheDocument()
    await waitFor(() =>
      expect(stockMovementsApi.listPage).toHaveBeenCalledWith({
        resource_id: 4,
        page: 1,
        page_size: 10,
      })
    )

    // achiziția cere prețul și arată prețul mediu după ea: (5 × 7 + 50 × 8,1) / 55 = 8
    const quantity = within(dialog).getByRole('textbox', { name: 'Cantitate (L)' })
    await userEvent.type(quantity, '50')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    expect(within(dialog).getByText(/Introdu prețul de cumpărare/)).toBeInTheDocument()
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
  })

  it('vânzarea arată costul la prețul mediu și marja; consumul nu are preț', async () => {
    renderWithProviders(<ResourcesPage />)

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    await userEvent.click(within(dieselRow).getByRole('button', { name: 'Mișcări de stoc' }))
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
    expect(within(dialog).queryByRole('textbox', { name: 'Client' })).not.toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(stockMovementsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'consumption', quantity: 2, unit_price: null })
      )
    )
  })

  it('o achiziție din istoric se anulează după confirmare', async () => {
    vi.mocked(stockMovementsApi.listPage).mockResolvedValue({
      items: [
        {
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
          created_at: '2026-11-20T08:00:00Z',
        },
        {
          id: 71,
          resource_id: 4,
          resource_name: 'Motorină',
          category: 'fuel',
          unit: 'L',
          movement_type: 'out',
          reason: 'sale',
          reason_label: 'Vânzare',
          operation_date: '2026-11-22',
          quantity_delta: -10,
          resulting_quantity: 35,
          unit_cost: 7,
          total_cost: 70,
          counterparty: 'Vecinul',
          document_number: '',
          document_unit_price: 9,
          document_total: 90,
          reversed_by_id: 72,
          notes: '',
          created_at: '2026-11-22T08:00:00Z',
        },
      ],
      total: 2,
      page: 1,
      page_size: 10,
    })
    vi.mocked(stockMovementsApi.reverse).mockResolvedValue({ id: 73 } as StockMovement)
    renderWithProviders(<ResourcesPage />)

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    await userEvent.click(within(dieselRow).getByRole('button', { name: 'Mișcări de stoc' }))
    const dialog = await screen.findByRole('dialog')
    const purchaseRow = (await within(dialog).findByText('FA-9')).closest('tr')!
    expect(within(purchaseRow).getByText('Petrom')).toBeInTheDocument()
    expect(within(purchaseRow).getByText('20.11.2026')).toBeInTheDocument()
    // vânzarea deja anulată nu mai are butonul și își arată marja
    const saleRow = within(dialog).getByText('Vecinul').closest('tr')!
    expect(within(saleRow).getByText('anulată')).toBeInTheDocument()
    expect(within(saleRow).getByText('marjă 20,00')).toBeInTheDocument()
    expect(within(saleRow).queryByRole('button', { name: /Anulează/ })).not.toBeInTheDocument()

    await userEvent.click(within(purchaseRow).getByRole('button', { name: 'Anulează achiziția' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Anulează mișcarea' }))
    await waitFor(() => expect(stockMovementsApi.reverse).toHaveBeenCalledWith(70, undefined))
  })

  it('dialogul de mișcări: stocul rezultat, ieșirea peste stoc și culturile închise', async () => {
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
    renderWithProviders(<ResourcesPage />)

    const dieselRow = (await screen.findByText('Motorină')).closest('tr')!
    await userEvent.click(within(dieselRow).getByRole('button', { name: 'Mișcări de stoc' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Sub pragul minim')).toBeInTheDocument()

    const quantity = within(dialog).getByRole('textbox', { name: 'Cantitate (L)' })
    await userEvent.type(quantity, '3')
    expect(within(dialog).getByText('Stoc după mișcare: 8 L')).toBeInTheDocument()

    // paiele balotate după închiderea culturii se pot lega de ea, ca recoltă
    expect(
      within(dialog).queryByRole('combobox', { name: /Cultură pe teren/ })
    ).not.toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Recoltă' }))
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Cultură pe teren/ }))
    expect(
      await screen.findByRole('option', { name: 'Grâu · Tarla Mica · Sezon 2025/2026' })
    ).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')

    await userEvent.click(within(dialog).getByRole('button', { name: 'Consum' }))
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '7')
    expect(within(dialog).getAllByText(/Ieșirea depășește stocul curent/).length).toBeGreaterThan(0)
    expect(within(dialog).getByRole('button', { name: 'Salvează' })).toBeDisabled()
    expect(stockMovementsApi.create).not.toHaveBeenCalled()
  })

  it('paginarea și filtrele se trimit la API; un filtru nou revine la prima pagină', async () => {
    vi.mocked(resourceApi.getResourcesPage).mockResolvedValue({
      items: [diesel, harvest],
      total: 60,
      page: 1,
      page_size: 25,
    })
    renderWithProviders(<ResourcesPage />)

    expect(await screen.findByText('1–25 din 60')).toBeInTheDocument()
    expect(resourceApi.getResourcesPage).toHaveBeenLastCalledWith({
      category: '',
      q: '',
      page: 1,
      page_size: 25,
    })

    await userEvent.click(screen.getByRole('button', { name: 'Pagina următoare' }))
    await waitFor(() =>
      expect(resourceApi.getResourcesPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, page_size: 25 })
      )
    )

    await userEvent.type(screen.getByRole('textbox', { name: 'Caută resursă' }), 'mot')
    await waitFor(() =>
      expect(resourceApi.getResourcesPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'mot', page: 1 })
      )
    )
  })
})
