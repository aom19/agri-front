import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fieldsApi, type Field } from '../../../../api/fields.api'
import { useNotificationStore } from '../../../../store/notification.store'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import FieldImportDialog from '../FieldImportDialog'

vi.mock('../../../../api/fields.api')
vi.mock('../../../map/components/ParcelMap', () => ({
  default: () => <div data-testid="parcel-map" />,
}))

const polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [28.2, 46.2],
      [28.21, 46.2],
      [28.21, 46.21],
      [28.2, 46.2],
    ],
  ],
}

const file = (features: object[]) =>
  new File([JSON.stringify({ type: 'FeatureCollection', features })], 'parcele.geojson', {
    type: 'application/geo+json',
  })

const existing = [{ id: 'f1', name: 'Tarla Veche', cadastral_number: '111' }] as Field[]

// T75: parcelele din fișier se previzualizează, se corectează și se importă deodată.
describe('FieldImportDialog', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    useNotificationStore.setState({ message: '' } as never)
  })

  it('importă parcelele alese, cu și fără contur', async () => {
    vi.mocked(fieldsApi.importMany).mockResolvedValue({ created: 2, fields: [] })
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<FieldImportDialog existing={existing} onClose={onClose} />)

    await user.upload(
      screen.getByTestId('field-import-file'),
      file([
        {
          type: 'Feature',
          properties: { name: 'Tarla Est', cad: '222', ha: 20 },
          geometry: polygon,
        },
        { type: 'Feature', properties: { name: 'Lunca' }, geometry: null },
        { type: 'Feature', properties: { name: 'Dublură', cad: '111', ha: 1 }, geometry: polygon },
      ])
    )

    // cadastralul existent nu se bifează; terenul fără contur cere suprafața
    expect(await screen.findByText('Numărul cadastral 111 există deja.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Importă Dublură' })).not.toBeChecked()
    expect(screen.getByText('Fără contur: completează suprafața.')).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'Importă 2 terenuri' })
    expect(submit).toBeDisabled()

    const areas = screen.getAllByRole('textbox', { name: 'Suprafață (ha)' })
    await user.type(areas[1], '7,5')
    expect(submit).toBeEnabled()
    await user.click(submit)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(vi.mocked(fieldsApi.importMany).mock.calls[0][0]).toEqual([
      { name: 'Tarla Est', cadastral_number: '222', area_ha: 20, geometry: polygon },
      { name: 'Lunca', cadastral_number: null, area_ha: 7.5, geometry: null },
    ])
    expect(useNotificationStore.getState().message).toBe('Am importat 2 terenuri (27,5 ha).')
  })

  it('arată pe rând problemele întoarse de server', async () => {
    vi.mocked(fieldsApi.importMany).mockRejectedValue(
      Object.assign(new Error('400'), {
        isAxiosError: true,
        response: {
          status: 400,
          data: {
            error: 'Importul are probleme',
            problems: [{ index: 0, message: 'numărul cadastral se repetă' }],
          },
        },
      })
    )
    const user = userEvent.setup()
    renderWithProviders(<FieldImportDialog existing={[]} onClose={vi.fn()} />)
    await user.upload(
      screen.getByTestId('field-import-file'),
      file([{ type: 'Feature', properties: { name: 'A', ha: 2 }, geometry: polygon }])
    )
    await user.click(await screen.findByRole('button', { name: 'Importă 1 teren' }))
    expect(await screen.findByText('numărul cadastral se repetă')).toBeInTheDocument()
  })
})
