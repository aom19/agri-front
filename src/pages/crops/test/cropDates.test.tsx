import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cropsApi, type FieldCrop } from '../../../api/crops.api'
import { fieldsApi } from '../../../api/fields.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import CloseFieldCropDialog from '../components/CloseFieldCropDialog'
import FieldCropDialog from '../components/FieldCropDialog'

vi.mock('../../../api/crops.api')
vi.mock('../../../api/fields.api')

const item = {
  id: 1,
  field_id: 'f1',
  field_name: 'Lot 1',
  season_id: 1,
  season_name: '2026',
  crop_id: 1,
  crop_name: 'Grâu',
  yield_unit: 't',
  status: 'open',
  planted_at: '2026-10-01',
  notes: '',
} as FieldCrop

// T143: recoltarea și închiderea nu pot fi înaintea semănatului.
describe('datele culturii pe teren', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(fieldsApi.getAll).mockResolvedValue([] as never)
    vi.mocked(cropsApi.updateFieldCrop).mockResolvedValue(item as never)
    vi.mocked(cropsApi.closeFieldCrop).mockResolvedValue(item as never)
  })

  it('la editare, recoltarea înaintea semănatului nu se trimite', async () => {
    renderWithProviders(
      <FieldCropDialog
        open
        item={item}
        defaultSeasonId={1}
        seasons={[{ id: 1, name: '2026' }] as never}
        crops={[{ id: 1, name: 'Grâu' }] as never}
        onClose={() => {}}
      />
    )
    const harvested = screen.getByLabelText('Recoltat la')
    fireEvent.change(harvested, { target: { value: '2020-01-01' } })
    await userEvent.click(screen.getByRole('button', { name: /Salvează/ }))
    expect(
      screen.getByText('Data recoltării (01.01.2020) este înaintea semănatului (01.10.2026).')
    ).toBeInTheDocument()
    expect(cropsApi.updateFieldCrop).not.toHaveBeenCalled()

    fireEvent.change(harvested, { target: { value: '2026-10-01' } })
    await userEvent.click(screen.getByRole('button', { name: /Salvează/ }))
    await waitFor(() => expect(cropsApi.updateFieldCrop).toHaveBeenCalled())
  })

  it('la închidere, la fel', async () => {
    renderWithProviders(<CloseFieldCropDialog item={item} onClose={() => {}} />)
    const closed = screen.getByLabelText('Data închiderii')
    fireEvent.change(closed, { target: { value: '2026-09-30' } })
    await userEvent.click(screen.getByRole('button', { name: 'Închide cultura' }))
    expect(
      screen.getByText('Data închiderii (30.09.2026) este înaintea semănatului (01.10.2026).')
    ).toBeInTheDocument()
    expect(cropsApi.closeFieldCrop).not.toHaveBeenCalled()

    fireEvent.change(closed, { target: { value: '2026-10-01' } })
    await userEvent.click(screen.getByRole('button', { name: 'Închide cultura' }))
    await waitFor(() => expect(cropsApi.closeFieldCrop).toHaveBeenCalled())
  })
})
