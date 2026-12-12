import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fieldsApi, type Field } from '../../../api/fields.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { renderWithProviders, setAuth } from '../../../test/utils'
import FieldsPage from '../FieldsPage'

vi.mock('../../../api/fields.api')
vi.mock('../../../api/profile.api')
vi.mock('../../../hooks/usePermissions', () => ({ useHasPermission: vi.fn() }))

const field: Field = {
  id: 'f1',
  name: 'Lot Nord',
  cadastral_number: null,
  area_ha: 12.5,
  geometry: null,
  created_at: '',
  updated_at: '',
}

const allow = (permissions: string[]) =>
  vi.mocked(useHasPermission).mockImplementation((p: string) => permissions.includes(p))

// T103: fără dreptul de scriere pe terenuri, pagina nu arată acțiunile pe care serverul le refuză
describe('FieldsPage, după drepturi', () => {
  beforeEach(() => {
    setAuth()
    vi.mocked(fieldsApi.getPage).mockResolvedValue({
      items: [field],
      total: 1,
      total_area_ha: 12.5,
    } as Awaited<ReturnType<typeof fieldsApi.getPage>>)
    vi.mocked(fieldsApi.getAll).mockResolvedValue([field])
  })

  it('vizitatorul vede terenurile, fără butoane de modificare', async () => {
    allow(['fields:read'])
    renderWithProviders(<FieldsPage />, { route: '/fields' })

    expect(await screen.findByText('Lot Nord')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vizualizează terenul' })).toBeInTheDocument()
    for (const name of ['Teren nou', 'Importă', 'Editează terenul', 'Șterge terenul']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('cu drept de scriere apar toate acțiunile', async () => {
    allow(['fields:read', 'fields:write'])
    renderWithProviders(<FieldsPage />, { route: '/fields' })

    expect(await screen.findByText('Lot Nord')).toBeInTheDocument()
    for (const name of ['Teren nou', 'Importă', 'Editează terenul', 'Șterge terenul']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })
})

// T109: „Nu există terenuri încă” apărea și când doar căutarea nu găsea nimic
describe('FieldsPage, fără rezultate', () => {
  const page = (items: Field[]) =>
    ({ items, total: items.length, total_area_ha: 0 }) as Awaited<
      ReturnType<typeof fieldsApi.getPage>
    >

  beforeEach(() => {
    setAuth()
    allow(['fields:read'])
    vi.mocked(fieldsApi.getAll).mockResolvedValue([field])
  })

  it('căutarea care nu găsește nimic spune asta și se poate reseta', async () => {
    vi.mocked(fieldsApi.getPage).mockImplementation(async (params) => page(params.q ? [] : [field]))
    const user = userEvent.setup()
    renderWithProviders(<FieldsPage />, { route: '/fields' })
    await screen.findByText('Lot Nord')

    await user.type(screen.getByLabelText('Caută teren'), 'zzz')
    expect(
      await screen.findByText('Nimic nu corespunde căutării sau filtrelor.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Nu există terenuri încă.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Resetează căutarea' }))
    expect(screen.queryByText('Nu există terenuri încă.')).not.toBeInTheDocument()
    expect(await screen.findByText('Lot Nord')).toBeInTheDocument()
    expect(screen.getByLabelText('Caută teren')).toHaveValue('')
  })

  it('fără niciun teren, mesajul rămâne cel de listă goală', async () => {
    vi.mocked(fieldsApi.getPage).mockResolvedValue(page([]))
    renderWithProviders(<FieldsPage />, { route: '/fields' })

    expect(await screen.findByText('Nu există terenuri încă.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Resetează căutarea' })).not.toBeInTheDocument()
  })
})
