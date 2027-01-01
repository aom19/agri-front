import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import type { LatLngTuple } from 'leaflet'
import { fieldsApi, type Field } from '../../../api/fields.api'
import { settingsApi } from '../../../api/settings.api'
import { useNotificationStore } from '../../../store/notification.store'
import { renderWithProviders, setAuth } from '../../../test/utils'
import FieldEditorPage from '../editor/FieldEditorPage'
import type { FieldDrawMapProps } from '../editor/FieldDrawMap'

vi.mock('../../../api/fields.api')
vi.mock('../../../api/settings.api')
// Leaflet nu se desenează în jsdom: harta e înlocuită de butoane care fac ce face harta
vi.mock('../editor/FieldDrawMap', () => ({
  default: (props: FieldDrawMapProps) => (
    <div data-testid="draw-map">
      <span>puncte: {props.points.map((p) => p.join(' ')).join(' | ')}</span>
      <span>alte terenuri: {props.otherFields.map((f) => f.name).join(', ')}</span>
      {(
        [
          [46.2, 28.2],
          [46.2, 28.21],
          [46.21, 28.21],
        ] as LatLngTuple[]
      ).map((point, i) => (
        <button key={i} onClick={() => props.onAddPoint(point)}>
          adaugă {i + 1}
        </button>
      ))}
      <button onClick={() => props.onMovePoint(0, [46.19, 28.19])}>mută primul</button>
      <button onClick={() => props.onInsertPoint(1, [46.195, 28.205])}>inserează</button>
      <button onClick={() => props.onRemovePoint(1)}>șterge al doilea</button>
    </div>
  ),
}))

const existing = {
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

const neighbour = {
  ...existing,
  id: '99999999-2222-3333-4444-555555555555',
  name: 'Lot Vecin',
} as Field

function Location() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

function renderEditor(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/fields/new" element={<FieldEditorPage />} />
      <Route path="/fields/:id/edit" element={<FieldEditorPage />} />
      <Route path="*" element={<Location />} />
    </Routes>,
    { route }
  )
}

// T83: adăugarea și editarea terenului pe o pagină întreagă, cu harta mare.
describe('FieldEditorPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    useNotificationStore.setState({ message: '' } as never)
    vi.mocked(fieldsApi.getAll).mockResolvedValue([existing, neighbour])
    vi.mocked(fieldsApi.getById).mockResolvedValue(existing)
    vi.mocked(settingsApi.get).mockRejectedValue(new Error('offline'))
  })

  it('creează un teren desenat; fără suprafață scrisă se salvează cea din contur', async () => {
    const user = userEvent.setup()
    vi.mocked(fieldsApi.create).mockResolvedValue({ ...existing, id: 'nou-1' })
    renderEditor('/fields/new?return=/fields')

    expect(screen.getByRole('heading', { name: 'Teren nou' })).toBeInTheDocument()
    expect(await screen.findByText('alte terenuri: Tarla Est, Lot Vecin')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Nume teren/), 'Tarla Nouă')
    await user.click(screen.getByRole('button', { name: 'adaugă 1' }))
    await user.click(screen.getByRole('button', { name: 'adaugă 2' }))
    // două puncte nu fac un contur
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(useNotificationStore.getState().message).toContain('cel puțin 3 puncte')
    expect(fieldsApi.create).not.toHaveBeenCalled()
    expect(screen.getByText('2 puncte, mai trebuie cel puțin 1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'adaugă 3' }))
    expect(screen.getByText(/Din contur: \d+,?\.?\d* ha/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvează' }))

    await waitFor(() => expect(fieldsApi.create).toHaveBeenCalled())
    const payload = vi.mocked(fieldsApi.create).mock.calls[0][0]
    expect(payload.name).toBe('Tarla Nouă')
    expect(payload.geometry?.coordinates[0]).toHaveLength(4)
    expect(payload.area_ha).toBeGreaterThan(40)
    expect(payload.area_ha).toBeLessThan(46)
    // după creare, pagina terenului nou
    expect(await screen.findByTestId('location')).toHaveTextContent('/fields/nou-1')
  })

  it('editează un teren: colțurile se mută, se inserează și se șterg; Ctrl+Z', async () => {
    const user = userEvent.setup()
    vi.mocked(fieldsApi.update).mockResolvedValue(existing)
    renderEditor(`/fields/${existing.id}/edit?return=/fields`)

    expect(await screen.findByRole('heading', { name: 'Editează: Tarla Est' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Nume teren/)).toHaveValue('Tarla Est')
    expect(screen.getByLabelText('Suprafață (ha)')).toHaveValue('20.5')
    // terenul editat nu apare printre celelalte
    expect(screen.getByText('alte terenuri: Lot Vecin')).toBeInTheDocument()
    expect(screen.getByText('puncte: 46.2 28.2 | 46.2 28.21 | 46.21 28.21')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'mută primul' }))
    await user.click(screen.getByRole('button', { name: 'inserează' }))
    expect(
      screen.getByText('puncte: 46.19 28.19 | 46.195 28.205 | 46.2 28.21 | 46.21 28.21')
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'șterge al doilea' }))
    await user.click(screen.getByRole('button', { name: 'adaugă 3' }))
    // Ctrl+Z scoate ultimul punct adăugat
    await user.keyboard('{Control>}z{/Control}')
    expect(screen.getByText('puncte: 46.19 28.19 | 46.2 28.21 | 46.21 28.21')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    await waitFor(() => expect(fieldsApi.update).toHaveBeenCalled())
    const [id, payload] = vi.mocked(fieldsApi.update).mock.calls[0]
    expect(id).toBe(existing.id)
    expect(payload.area_ha).toBe(20.5)
    expect(payload.geometry?.coordinates[0][0]).toEqual([28.19, 46.19])
    expect(await screen.findByTestId('location')).toHaveTextContent('/fields')
  })

  it('fără contur cere suprafața; „Anulează” duce înapoi', async () => {
    const user = userEvent.setup()
    renderEditor('/fields/new')

    await user.type(screen.getByLabelText(/Nume teren/), 'Lot fără hartă')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(useNotificationStore.getState().message).toContain('completează suprafața')
    expect(fieldsApi.create).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Anulează' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/fields')
  })

  // T106: suprafața are o limită rezonabilă; numele dublat vine ca mesaj de la server
  it('oprește o suprafață absurdă și arată numele deja folosit', async () => {
    const user = userEvent.setup()
    renderEditor('/fields/new')

    await user.type(screen.getByLabelText(/Nume teren/), 'Lot Nord')
    await user.type(screen.getByLabelText('Suprafață (ha)'), '1000000000000')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(useNotificationStore.getState().message).toBe(
      'Suprafața unui teren poate fi cel mult 10000 ha.'
    )
    expect(fieldsApi.create).not.toHaveBeenCalled()

    vi.mocked(fieldsApi.create).mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { error: 'Există deja un teren cu numele „Lot Nord”.' } },
    })
    await user.clear(screen.getByLabelText('Suprafață (ha)'))
    await user.type(screen.getByLabelText('Suprafață (ha)'), '12')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(await screen.findByText('Există deja un teren cu numele „Lot Nord”.')).toBeVisible()
  })

  // T116: motivul numește lucrările, deci rămâne în formular până la următoarea salvare
  it('arată în formular de ce terenul nu poate fi micșorat', async () => {
    const user = userEvent.setup()
    const reason =
      'Terenul nu poate avea 5 ha. Are pe o suprafață mai mare: cultura deschisă Grâu (20 ha).'
    vi.mocked(fieldsApi.update)
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 409, data: { error: reason } },
      })
      .mockResolvedValue(existing)
    renderEditor(`/fields/${existing.id}/edit?return=/fields`)

    const area = await screen.findByLabelText('Suprafață (ha)')
    await user.clear(area)
    await user.type(area, '5')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(await screen.findByText(reason)).toBeVisible()
    expect(area).toHaveValue('5')

    await user.clear(area)
    await user.type(area, '20')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/fields')
    expect(screen.queryByText(reason)).not.toBeInTheDocument()
  })
})
