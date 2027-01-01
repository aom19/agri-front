import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cropsApi, type FieldCrop } from '../../../api/crops.api'
import { fieldsApi } from '../../../api/fields.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { renderWithProviders, setAuth } from '../../../test/utils'
import CloseFieldCropDialog from '../components/CloseFieldCropDialog'
import FieldCropDialog from '../components/FieldCropDialog'
import FieldCropsPage from '../FieldCropsPage'

vi.mock('../../../api/crops.api')
vi.mock('../../../api/fields.api')
vi.mock('../../../hooks/usePermissions', () => ({ useHasPermission: vi.fn() }))

const season = { id: 1, name: '2026', start_date: '2026-01-01', is_active: true }
const crop = { id: 1, name: 'Grâu', yield_unit: 't' }

const fieldCrop = (overrides: Partial<FieldCrop>) =>
  ({
    id: 1,
    field_id: 'f1',
    field_name: 'Lot 1',
    season_id: 1,
    season_name: '2026',
    crop_id: 1,
    crop_name: 'Grâu',
    yield_unit: 't',
    status: 'open',
    notes: '',
    ...overrides,
  }) as FieldCrop

describe('corectarea recoltei înregistrate în stoc (T132)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(useHasPermission).mockReturnValue(true)
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([season] as never)
    vi.mocked(cropsApi.getCrops).mockResolvedValue([crop] as never)
    vi.mocked(fieldsApi.getAll).mockResolvedValue([] as never)
  })

  it('butonul de recoltă e activ la producția 0 doar dacă e ceva de scos din stoc', async () => {
    const items = [
      fieldCrop({
        id: 1,
        field_name: 'De scos',
        production_total: 0,
        harvest_recorded_quantity: 20,
      }),
      fieldCrop({
        id: 2,
        field_name: 'Golită',
        production_total: 0,
        harvest_recorded_quantity: 0,
      }),
      fieldCrop({ id: 3, field_name: 'Fără producție' }),
      fieldCrop({
        id: 4,
        field_name: 'La zi',
        production_total: 20,
        harvest_recorded_quantity: 20,
      }),
    ]
    vi.mocked(cropsApi.getFieldCropsPage).mockResolvedValue({ items, total: 4 } as never)
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue(items as never)
    renderWithProviders(<FieldCropsPage />)

    const button = async (name: string) =>
      within(await screen.findByRole('row', { name: new RegExp(name) })).getByRole('button', {
        name: 'Înregistrează recolta în stoc',
      })
    expect(await button('De scos')).toBeEnabled()
    expect(await button('Golită')).toBeDisabled()
    expect(await button('Fără producție')).toBeDisabled()
    expect(await button('La zi')).toBeDisabled()
    expect(screen.getByRole('row', { name: /Golită/ })).toHaveTextContent('neînregistrată')
  })

  it('închiderea drept compromisă anunță cât iese din stoc', async () => {
    renderWithProviders(
      <CloseFieldCropDialog
        item={fieldCrop({ production_total: 20, harvest_recorded_quantity: 20 })}
        onClose={() => {}}
      />
    )
    expect(screen.queryByText(/va fi scoasă din stoc/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Compromisă' }))
    expect(screen.getByText(/\(20 t\) va fi scoasă din stoc/)).toBeInTheDocument()
  })

  it('cultura e blocată la editare cât timp recolta e în stoc', async () => {
    const dialog = (item: FieldCrop) => (
      <FieldCropDialog
        open
        item={item}
        defaultSeasonId={1}
        seasons={[season] as never}
        crops={[crop] as never}
        onClose={() => {}}
      />
    )
    const { unmount } = renderWithProviders(dialog(fieldCrop({ harvest_recorded_quantity: 20 })))
    expect(screen.getByRole('combobox', { name: 'Cultură' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(screen.getByText(/Recolta e în stoc la această cultură/)).toBeInTheDocument()
    unmount()

    renderWithProviders(dialog(fieldCrop({ harvest_recorded_quantity: 0 })))
    expect(screen.getByRole('combobox', { name: 'Cultură' })).not.toHaveAttribute('aria-disabled')
  })
})
