import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { auditApi } from '../../../../api/audit.api'
import { cropsApi } from '../../../../api/crops.api'
import { operationPackageApi } from '../../../../api/operationPackage.api'
import { permissionsApi } from '../../../../api/permissions.api'
import { resourceApi } from '../../../../api/resource.api'
import { rolesApi } from '../../../../api/roles.api'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import AuditLogPage from '../AuditLogPage'

vi.mock('../../../../api/audit.api')
vi.mock('../../../../api/crops.api')
vi.mock('../../../../api/operationPackage.api')
vi.mock('../../../../api/permissions.api')
vi.mock('../../../../api/resource.api')
vi.mock('../../../../api/roles.api')

// T108: alimentările apăreau ca „refuel” / „create”, cu modificările ca JSON.
describe('AuditLogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    // numele se caută doar în listele pe care rolul le poate citi (T148)
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue([
      { id: 1, name: 'resources:read', description: '' },
    ])
    vi.mocked(operationPackageApi.getAll).mockResolvedValue([])
    vi.mocked(cropsApi.getCrops).mockResolvedValue([])
    vi.mocked(rolesApi.getAll).mockResolvedValue([])
    vi.mocked(resourceApi.getAllResources).mockResolvedValue([
      { id: 1, name: 'Motorină', unit: 'L' },
    ] as never)
    vi.mocked(auditApi.getPage).mockResolvedValue({
      items: [
        {
          id: 1,
          entity_type: 'refuel',
          entity_id: '12',
          action: 'cancel',
          actor_id: 17,
          actor_name: 'Ana Admin',
          changes: {
            liters: 40,
            machine: 'TR-07',
            machine_id: 7,
            resource_id: 1,
            hour_meter: null,
          },
          created_at: '2026-12-10T17:00:00Z',
        },
      ],
      total: 1,
    } as never)
  })

  it('arată alimentarea în română, cu modificările ca listă', async () => {
    renderWithProviders(<AuditLogPage />)

    const row = (await screen.findByText('Alimentare')).closest('tr')!
    expect(within(row).getByText('Anulare')).toBeInTheDocument()
    expect(await within(row).findByText(/Motorină/)).toBeInTheDocument()
    expect(
      within(row)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['Mașină: TR-07', 'Resursă: Motorină', 'Cantitate: 40 L'])
    expect(row).not.toHaveTextContent(/refuel|cancel|[{}]/)
  })

  it('filtrul are și alimentările', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AuditLogPage />)
    await screen.findByText('Alimentare')

    await user.click(screen.getByRole('combobox', { name: 'Tip entitate' }))
    await user.click(await screen.findByRole('option', { name: 'Alimentări' }))
    expect(auditApi.getPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ entity_type: 'refuel' })
    )
  })
})
