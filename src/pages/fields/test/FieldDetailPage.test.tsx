import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { fieldsApi, type Field } from '../../../api/fields.api'
import { cropsApi, type FieldCrop } from '../../../api/crops.api'
import { fieldOperationsApi, type FieldOperation } from '../../../api/fieldOperation.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { weatherApi } from '../../../api/weather.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import FieldDetailPage from '../FieldDetailPage'

vi.mock('../../../api/fields.api')
vi.mock('../../../api/crops.api')
vi.mock('../../../api/fieldOperation.api')
vi.mock('../../../api/permissions.api')
vi.mock('../../../api/weather.api')
// Leaflet nu se desenează în jsdom
vi.mock('../../map/components/ParcelMap', () => ({
  default: (props: { features: { properties: { name: string } }[] }) => (
    <div data-testid="parcel-map">{props.features.map((f) => f.properties.name).join(',')}</div>
  ),
}))

const field = {
  id: '11111111-2222-3333-4444-555555555555',
  name: 'Tarla Est',
  cadastral_number: '2925501.003.01',
  area_ha: 20.5,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [28.2, 46.2],
        [28.21, 46.2],
        [28.21, 46.21],
        [28.2, 46.2],
      ],
    ],
  },
} as Field

const crop = (
  id: number,
  season: string,
  start: string,
  name: string,
  status: FieldCrop['status']
) =>
  ({
    id,
    field_id: field.id,
    field_name: field.name,
    season_id: id,
    season_name: season,
    season_start: start,
    season_end: '',
    crop_id: id,
    crop_name: name,
    yield_unit: 't',
    status,
    planted_area_ha: 20.5,
    production_total: status === 'closed' ? 64.2 : null,
    yield_per_ha: status === 'closed' ? 3.13 : null,
    notes: '',
  }) as unknown as FieldCrop

function renderPage(permissions: string[]) {
  vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
    permissions.map((name, i) => ({ id: i + 1, name, description: '' })) as Permission[]
  )
  return renderWithProviders(
    <Routes>
      <Route path="/fields/:id" element={<FieldDetailPage />} />
    </Routes>,
    { route: `/fields/${field.id}` }
  )
}

// T48: pagina terenului adună harta, cultura curentă, lucrările și culturile pe sezoane.
describe('FieldDetailPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(fieldsApi.getById).mockResolvedValue(field)
    vi.mocked(cropsApi.getFieldCrops).mockResolvedValue([
      crop(1, 'Sezon 2025/2026', '2025-07-15', 'Rapiță', 'closed'),
      crop(2, 'Sezon 2026/2027', '2026-07-15', 'Grâu', 'open'),
    ])
    vi.mocked(fieldOperationsApi.getStatusCounts).mockResolvedValue({
      total: 14,
      planned: 1,
      in_progress: 0,
      completed: 13,
      canceled: 0,
    })
    vi.mocked(fieldOperationsApi.getPage).mockResolvedValue({
      items: [
        {
          id: 5,
          field_id: field.id,
          field_name: field.name,
          operation_type_name: 'Arat',
          status: 'planned',
          support_crews: [],
          notes: '',
          completion_notes: '',
        } as unknown as FieldOperation,
      ],
      total: 1,
      page: 1,
      page_size: 25,
    })
    vi.mocked(weatherApi.getForecast).mockResolvedValue({
      location: 'Ferma',
      source: '',
      fetched_at: '',
      days: [],
    })
    vi.mocked(weatherApi.getWarnings).mockResolvedValue([])
  })

  it('arată terenul, cultura deschisă, lucrările lui și culturile pe sezoane', async () => {
    renderPage([
      'fields:read',
      'fields:write',
      'field_operations:read',
      'field_operations:write',
      'crops:read',
    ])

    expect(await screen.findByRole('heading', { name: 'Tarla Est' })).toBeInTheDocument()
    expect(await screen.findByText('Grâu · Sezon 2026/2027')).toBeInTheDocument()
    expect(screen.getByText('Cadastral 2925501.003.01')).toBeInTheDocument()
    expect(screen.getByTestId('parcel-map')).toHaveTextContent('Tarla Est')
    expect(await screen.findByText('Arat')).toBeInTheDocument()
    expect(fieldOperationsApi.getPage).toHaveBeenCalledWith(
      expect.objectContaining({ field_id: field.id })
    )
    expect(screen.getByRole('button', { name: 'Editează' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lucrare nouă' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Culturi' }))
    const rows = within(screen.getByRole('table', { name: 'Culturile terenului' })).getAllByRole(
      'row'
    )
    // cea mai nouă prima
    expect(rows[1]).toHaveTextContent('Sezon 2026/2027')
    expect(rows[2]).toHaveTextContent('64,2 t')
    expect(cropsApi.getFieldCrops).toHaveBeenCalledWith({ field_id: field.id })
  })

  it('fără rapoarte nu are Costuri și Meteo; fără drept de scriere nu are butoane', async () => {
    renderPage(['fields:read', 'field_operations:read', 'crops:read'])

    expect(await screen.findByRole('heading', { name: 'Tarla Est' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Costuri' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Meteo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editează' })).not.toBeInTheDocument()
  })
})
