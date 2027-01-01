import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  cropsApi,
  type Crop,
  type CropVariety,
  type FieldCrop,
  type Season,
} from '../../../api/crops.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import CropCatalogPage from '../CropCatalogPage'

vi.mock('../../../api/crops.api')
vi.mock('../../../hooks/usePermissions', () => ({ useHasPermission: () => true }))

const crop = (id: number, name: string) =>
  ({ id, name, category: 'cereale', yield_unit: 't', notes: '', color: '#E3B505' }) as Crop

const variety = (id: number, cropId: number, name: string, patch: Partial<CropVariety> = {}) =>
  ({
    id,
    crop_id: cropId,
    crop_name: '',
    yield_unit: 't',
    name,
    kind: 'variety',
    producer: '',
    maturity_group: '',
    notes: '',
    archived: false,
    field_crops_count: 1,
    seasons_count: 1,
    total_area_ha: 10,
    avg_yield_per_ha: null,
    seed_resources: [],
    ...patch,
  }) as CropVariety

const fieldCrop = (id: number, patch: Partial<FieldCrop>) =>
  ({ id, field_id: `f${id}`, season_id: 2, status: 'open', ...patch }) as FieldCrop

const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })

describe('CropCatalogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([
      { id: 2, name: 'Sezon 2026/2027', start_date: '2026-09-01', is_active: true },
      { id: 1, name: 'Sezon 2025/2026', start_date: '2025-09-01', is_active: false },
    ] as Season[])
    vi.mocked(cropsApi.getCrops).mockResolvedValue([crop(1, 'Grâu'), crop(2, 'Porumb')])
    vi.mocked(cropsApi.getCropVarieties).mockResolvedValue([
      variety(11, 1, 'Glosa', { avg_yield_per_ha: 4.1 }),
      variety(12, 1, 'Izvor', { avg_yield_per_ha: 4.6 }),
      variety(13, 1, 'Kuialnik', { archived: true }),
      variety(21, 2, 'P9911', { kind: 'hybrid', field_crops_count: 0 }),
    ])
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue([
      fieldCrop(1, { crop_id: 1, variety_id: 11, field_name: 'La Iaz', planted_area_ha: 30 }),
      fieldCrop(2, {
        crop_id: 1,
        variety_id: 11,
        season_id: 1,
        status: 'closed',
        planted_area_ha: 10,
        production_total: 41,
      }),
    ])
  })

  it('arată întâi cultura semănată în sezon, cu hibrizii în ordinea randamentului', async () => {
    renderWithProviders(<CropCatalogPage />)
    const detail = await screen.findByRole('region', { name: 'Grâu' })
    const names = within(detail)
      .getAllByRole('button', { expanded: false })
      .map((button) => button.textContent)
    expect(names[0]).toMatch(/^Izvor.*Cea mai mare medie/)
    expect(names[1]).toMatch(/^Glosa/)
    expect(names[2]).toBe('Arhivați (1)')
    expect(screen.queryByText('Kuialnik')).not.toBeInTheDocument()
    // semănată deja: nu se poate șterge
    expect(screen.queryByRole('button', { name: 'Șterge cultura' })).not.toBeInTheDocument()
  })

  it('deschide hibridul pe loc, cu istoricul, terenurile și arhivarea', async () => {
    vi.mocked(cropsApi.updateCropVariety).mockResolvedValue(variety(11, 1, 'Glosa'))
    const user = userEvent.setup()
    renderWithProviders(<CropCatalogPage />)
    await screen.findByRole('region', { name: 'Grâu' })
    await user.click(row('Glosa'))
    expect(row('Glosa')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('La Iaz')).toBeInTheDocument()
    expect(screen.getByLabelText(/2025\/2026: 4,1 t\/ha.*media culturii/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Arhivează' }))
    await waitFor(() =>
      expect(cropsApi.updateCropVariety).toHaveBeenCalledWith(
        11,
        expect.objectContaining({ name: 'Glosa', archived: true })
      )
    )
  })

  it('caută după hibrid și adaugă unul nou din lista culturii', async () => {
    vi.mocked(cropsApi.createCropVariety).mockResolvedValue(variety(22, 2, 'DKC 4590'))
    const user = userEvent.setup()
    renderWithProviders(<CropCatalogPage />)
    await screen.findByRole('region', { name: 'Grâu' })
    await user.type(screen.getByLabelText('Caută o cultură sau un hibrid'), 'p99')
    const detail = await screen.findByRole('region', { name: 'Porumb' })
    expect(within(detail).getByRole('button', { name: /^P9911/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    await user.type(screen.getByLabelText('Adaugă un hibrid sau un soi'), 'DKC 4590{Enter}')
    await waitFor(() =>
      expect(cropsApi.createCropVariety).toHaveBeenCalledWith(
        expect.objectContaining({ crop_id: 2, name: 'DKC 4590', kind: 'hybrid' })
      )
    )
  })
})
