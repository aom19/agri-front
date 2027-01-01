import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cropsApi, type Season } from '../../../api/crops.api'
import { mapApi, type MapCropsResponse, type MapCropProperties } from '../../../api/map.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import MapPage from '../MapPage'

vi.mock('../../../api/crops.api')
vi.mock('../../../api/map.api')
vi.mock('../../../api/permissions.api')
// Leaflet nu se desenează în jsdom: fiecare teren devine un buton care îl alege
vi.mock('../components/ParcelMap', () => ({
  default: (props: {
    features: { properties: MapCropProperties }[]
    onSelect: (p: MapCropProperties) => void
  }) => (
    <div data-testid="parcel-map">
      {props.features.map((f) => (
        <button key={f.properties.field_id} onClick={() => props.onSelect(f.properties)}>
          teren {f.properties.name}
        </button>
      ))}
    </div>
  ),
}))

const seasons = [
  { id: 1, name: 'Sezon 2025/2026', is_active: false },
  { id: 2, name: 'Sezon 2026/2027', is_active: true },
] as Season[]

const crops = (season: Season): MapCropsResponse => ({
  type: 'FeatureCollection',
  season,
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [] },
      properties: {
        field_id: 'f1',
        name: 'Tarla Est',
        area_ha: 20,
        crop_id: 3,
        crop_name: 'Grâu',
        variety_name: null,
        color: '#e0b020',
        seeded_at: '2026-10-01',
        days_since_seeding: 66,
        last_work_type: null,
        last_work_label: null,
        last_work_date: null,
      },
    },
  ],
  summary: [
    { crop_id: 3, crop_name: 'Grâu', color: '#e0b020', fields_count: 1, total_area_ha: 20 },
  ],
  fields_without_crop: 0,
  fields_without_crop_area_ha: 0,
})

// T47: harta și legenda culturilor în prim-plan, fără card gol pentru detalii.
describe('MapPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue([
      { id: 1, name: 'fields:read', description: '' },
    ] as Permission[])
    vi.mocked(cropsApi.getSeasons).mockResolvedValue(seasons)
    vi.mocked(mapApi.getCrops).mockImplementation(async (seasonId) =>
      crops(seasons.find((s) => s.id === seasonId) ?? seasons[1])
    )
  })

  it('arată legenda înaintea detaliilor și sezonul activ în antet', async () => {
    const user = userEvent.setup()
    renderWithProviders(<MapPage />, { route: '/map' })

    const legend = await screen.findByRole('region', { name: 'Culturi' })
    expect(await within(legend).findByText('Grâu')).toBeInTheDocument()
    expect(within(legend).getByText(/Apasă pe un teren pentru detalii/)).toBeInTheDocument()
    expect(screen.queryByText('Apasă pe un teren ca să-i vezi detaliile.')).not.toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Sezon' })).toHaveTextContent(
      'Sezon 2026/2027 (activ)'
    )

    await user.click(await screen.findByRole('button', { name: 'teren Tarla Est' }))
    const panel = screen.getByRole('region', { name: 'Detalii Tarla Est' })
    expect(within(panel).getByRole('link', { name: 'Deschide terenul' })).toHaveAttribute(
      'href',
      '/fields/f1'
    )
    expect(within(legend).queryByText(/Apasă pe un teren pentru detalii/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: 'Sezon' }))
    await user.click(await screen.findByRole('option', { name: 'Sezon 2025/2026' }))
    await waitFor(() => expect(mapApi.getCrops).toHaveBeenLastCalledWith(1))
  })

  it('selectorul de sezon apare doar pe harta culturilor', async () => {
    vi.mocked(mapApi.getWorks).mockResolvedValue({
      type: 'FeatureCollection',
      features: [],
      summary: [],
      fields_without_works: 0,
      fields_without_works_area_ha: 0,
    } as never)
    renderWithProviders(<MapPage />, { route: '/map?tab=works' })
    expect(await screen.findByRole('region', { name: 'Etapa terenurilor' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Sezon' })).not.toBeInTheDocument()
  })
})
