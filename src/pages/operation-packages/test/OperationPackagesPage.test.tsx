import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { operationApi, type OperationTemplate } from '../../../api/operation.api'
import { operationPackageApi, type OperationPackage } from '../../../api/operationPackage.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { useNotificationStore } from '../../../store/notification.store'
import { renderWithProviders, setAuth } from '../../../test/utils'
import OperationPackagesPage from '../OperationPackagesPage'

vi.mock('../../../api/operation.api')
vi.mock('../../../api/operationPackage.api')
vi.mock('../../../api/fields.api')
vi.mock('../../../api/settings.api')
vi.mock('../../../api/permissions.api')

const templates = [
  { id: 18, name: 'Cosit lucernă', operation_type: 'mowing' },
  { id: 19, name: 'Balotat lucernă', operation_type: 'baling' },
] as OperationTemplate[]

const lucerne: OperationPackage = {
  id: 1,
  name: 'Lucernă, o coasă',
  description: 'Coasa de primăvară',
  created_at: '',
  updated_at: '',
  steps: [
    { id: 1, position: 0, template_id: 18, offset_days: 0, template_name: 'Cosit lucernă' },
    { id: 2, position: 1, template_id: 19, offset_days: 2, template_name: 'Balotat lucernă' },
  ],
}

// T58: pachetele de lucrări se definesc o dată și se planifică apoi dintr-un formular.
describe('OperationPackagesPage', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    useNotificationStore.setState({ message: '' } as never)
    vi.mocked(operationApi.getAllTemplates).mockResolvedValue(templates)
    vi.mocked(operationPackageApi.getAll).mockResolvedValue([lucerne])
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue(
      ['operations:read', 'operations:write'].map((name) => ({ name }) as Permission)
    )
  })

  it('arată lucrările pachetului în ordine, cu ziua fiecăreia', async () => {
    renderWithProviders(<OperationPackagesPage />)

    expect(await screen.findByText('Lucernă, o coasă')).toBeInTheDocument()
    expect(screen.getByText('2 lucrări în 3 zile · Coasa de primăvară')).toBeInTheDocument()
    expect(screen.getByText('Cosit lucernă · ziua 1')).toBeInTheDocument()
    expect(screen.getByText('Balotat lucernă · ziua 3')).toBeInTheDocument()
  })

  it('creează un pachet, cu zilele numărate de la 1', async () => {
    vi.mocked(operationPackageApi.create).mockResolvedValue(lucerne)
    const user = userEvent.setup()
    renderWithProviders(<OperationPackagesPage />)

    await user.click(await screen.findByRole('button', { name: 'Pachet nou' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Salvează' }))
    expect(within(dialog).getByText('Numele e obligatoriu.')).toBeInTheDocument()
    expect(within(dialog).getByText('Lucrarea 1: Alege template-ul.')).toBeInTheDocument()

    await user.type(within(dialog).getByRole('textbox', { name: /Nume/ }), 'Lucernă rapid')
    const pick = async (index: number, name: string) => {
      await user.click(within(dialog).getAllByRole('combobox', { name: 'Template' })[index])
      await user.click(await screen.findByRole('option', { name: new RegExp(name) }))
    }
    await pick(0, 'Cosit lucernă')
    await user.click(within(dialog).getByRole('button', { name: 'Adaugă lucrare' }))
    await pick(1, 'Balotat lucernă')
    const days = within(dialog).getAllByRole('spinbutton', { name: 'Ziua' })
    await user.clear(days[1])
    await user.type(days[1], '3')
    await user.click(within(dialog).getByRole('button', { name: 'Salvează' }))

    await waitFor(() =>
      expect(operationPackageApi.create).toHaveBeenCalledWith({
        name: 'Lucernă rapid',
        description: '',
        steps: [
          { template_id: 18, offset_days: 0 },
          { template_id: 19, offset_days: 2 },
        ],
      })
    )
    expect(useNotificationStore.getState().message).toBe('Pachetul a fost creat.')
  })

  it('nu salvează o lucrare care începe înaintea celei de dinainte', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OperationPackagesPage />)

    await user.click(await screen.findByRole('button', { name: 'Editează Lucernă, o coasă' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Mută lucrarea 2 mai sus' }))
    await user.click(within(dialog).getByRole('button', { name: 'Salvează' }))

    expect(
      within(dialog).getByText('Lucrarea 2: Începe înaintea lucrării de dinainte.')
    ).toBeInTheDocument()
    expect(operationPackageApi.update).not.toHaveBeenCalled()
  })

  it('șterge pachetul după confirmare', async () => {
    vi.mocked(operationPackageApi.delete).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderWithProviders(<OperationPackagesPage />)

    await user.click(await screen.findByRole('button', { name: 'Șterge Lucernă, o coasă' }))
    await user.click(await screen.findByRole('button', { name: 'Șterge' }))

    await waitFor(() => expect(operationPackageApi.delete).toHaveBeenCalledWith(1))
    expect(useNotificationStore.getState().message).toBe('Pachetul a fost șters.')
  })
})
