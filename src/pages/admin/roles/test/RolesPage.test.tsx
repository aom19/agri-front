import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { permissionsApi, type Permission } from '../../../../api/permissions.api'
import { rolesApi, type Role } from '../../../../api/roles.api'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import RolesPage from '../RolesPage'

vi.mock('../../../../api/roles.api')
vi.mock('../../../../api/permissions.api')

const role = (id: number, name: string, extra: Partial<Role> = {}): Role => ({
  id,
  code: name.toLowerCase(),
  name,
  description: '',
  data_scope: 'all',
  user_count: 0,
  locked: false,
  system: false,
  created_at: '2026-01-01T00:00:00Z',
  ...extra,
})

const roles = [
  role(1, 'Administrator', { locked: true, system: true, user_count: 1 }),
  role(3, 'Operator', { code: 'operator', system: true, data_scope: 'own' }),
  role(10, 'Contabil', { user_count: 2 }),
  role(11, 'Agronom'),
]

const permissions: Permission[] = [
  { id: 1, name: 'machines:read', description: 'Vizualizare mașini', own_scope: true },
  {
    id: 2,
    name: 'machines:write',
    description: 'Editare mașini',
    requires: ['machines:read'],
  },
  { id: 3, name: 'reports:read', description: 'Vizualizare rapoarte' },
]

const mine = (...names: string[]) =>
  vi
    .mocked(permissionsApi.getMyPermissions)
    .mockResolvedValue(names.map((name, id) => ({ id, name, description: '' })))

// T148: adminul creează, editează și șterge roluri
describe('RolesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    mine('roles:read', 'roles:write')
    vi.mocked(rolesApi.getAll).mockResolvedValue(roles)
    vi.mocked(rolesApi.getRolePermissions).mockResolvedValue([permissions[0]])
    vi.mocked(permissionsApi.getAllPermissions).mockResolvedValue(permissions)
    vi.mocked(rolesApi.create).mockResolvedValue(role(12, 'Mecanic'))
    vi.mocked(rolesApi.update).mockResolvedValue(roles[3])
    vi.mocked(rolesApi.remove).mockResolvedValue(undefined)
  })

  it('administratorul nu se modifică, rolurile de bază și cele folosite nu se șterg', async () => {
    renderWithProviders(<RolesPage />)
    expect(await screen.findByLabelText('Editează rolul Contabil')).toBeInTheDocument()

    expect(screen.queryByLabelText('Editează rolul Administrator')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Șterge rolul Administrator')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Editează rolul Operator')).toBeInTheDocument()
    expect(screen.queryByLabelText('Șterge rolul Operator')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Șterge rolul Contabil')).toBeDisabled()
    expect(screen.getByLabelText('Șterge rolul Agronom')).toBeEnabled()
  })

  it('fără roles:write, pagina doar arată rolurile', async () => {
    mine('roles:read')
    renderWithProviders(<RolesPage />)

    const row = (await screen.findByText('Agronom')).closest('tr')!
    expect(within(row).getAllByRole('button')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Rol nou' })).not.toBeInTheDocument()

    await userEvent.click(within(row).getByRole('button'))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Vizualizare mașini')).toBeInTheDocument()
  })

  it('creează un rol: scrierea aduce citirea, „doar ale lui” scoate ce e al fermei', async () => {
    renderWithProviders(<RolesPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Rol nou' }))
    const dialog = await screen.findByRole('dialog')

    await userEvent.click(await within(dialog).findByRole('button', { name: 'Creează' }))
    expect(within(dialog).getByText('Scrie numele rolului.')).toBeInTheDocument()
    expect(within(dialog).getByText('Alege cel puțin o permisiune.')).toBeInTheDocument()
    expect(rolesApi.create).not.toHaveBeenCalled()

    await userEvent.type(within(dialog).getByLabelText(/Nume/), 'Mecanic')
    const machines = within(dialog).getByRole('group', { name: 'Mașini' })
    await userEvent.click(within(machines).getByLabelText('Scriere'))
    expect(within(machines).getByLabelText('Citire')).toBeChecked()

    await userEvent.click(within(dialog).getByLabelText(/Doar ale lui/))
    expect(within(machines).getByLabelText('Scriere')).not.toBeChecked()
    expect(within(machines).getByLabelText('Scriere')).toBeDisabled()
    expect(within(machines).getByLabelText('Citire')).toBeChecked()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Creează' }))
    await waitFor(() =>
      expect(rolesApi.create).toHaveBeenCalledWith({
        name: 'Mecanic',
        description: '',
        data_scope: 'own',
        permissions: ['machines:read'],
      })
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('editarea pornește de la permisiunile rolului; operatorul rămâne cu lucrările lui', async () => {
    renderWithProviders(<RolesPage />)
    await userEvent.click(await screen.findByLabelText('Editează rolul Operator'))
    const dialog = await screen.findByRole('dialog')
    const machines = await within(dialog).findByRole('group', { name: 'Mașini' })
    expect(within(machines).getByLabelText('Citire')).toBeChecked()
    expect(within(dialog).getByLabelText(/Toate/)).toBeDisabled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    await waitFor(() =>
      expect(rolesApi.update).toHaveBeenCalledWith(3, {
        name: 'Operator',
        description: '',
        data_scope: 'own',
        permissions: ['machines:read'],
      })
    )
  })

  it('șterge un rol nefolosit, după confirmare', async () => {
    renderWithProviders(<RolesPage />)
    await userEvent.click(await screen.findByLabelText('Șterge rolul Agronom'))
    expect(rolesApi.remove).not.toHaveBeenCalled()
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Șterge' })
    )
    await waitFor(() => expect(rolesApi.remove).toHaveBeenCalledWith(11))
  })
})
