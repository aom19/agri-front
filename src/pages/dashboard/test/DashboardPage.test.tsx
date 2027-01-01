import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { dashboardApi } from '../../../api/dashboard.api'
import { fieldOperationsApi } from '../../../api/fieldOperation.api'
import { profileApi, type UserProfile } from '../../../api/profile.api'
import type { DataScope } from '../../../api/roles.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useAuthStore } from '../../../store/auth.store'
import { renderWithProviders, setAuth } from '../../../test/utils'
import DashboardPage from '../DashboardPage'

vi.mock('../../../api/dashboard.api')
vi.mock('../../../api/fieldOperation.api')
vi.mock('../../../api/profile.api')
vi.mock('../../../hooks/usePermissions', () => ({ useHasPermission: vi.fn() }))

const profile = (data_scope: DataScope) =>
  ({ data: { first_name: 'Elena', data_scope } as UserProfile }) as Awaited<
    ReturnType<typeof profileApi.get>
  >

const dashboardCalls = () =>
  vi.mocked(dashboardApi.getCards).mock.calls.length +
  vi.mocked(dashboardApi.getQuickStats).mock.calls.length +
  vi.mocked(dashboardApi.getActivity).mock.calls.length

// T104: operatorul nu are dashboard:read, deci tabloul lui nu cere datele managerului
describe('DashboardPage, după datele văzute de rol', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    useAuthStore.setState({ user: null })
    vi.mocked(fieldOperationsApi.getAll).mockResolvedValue([])
    vi.mocked(dashboardApi.getCards).mockResolvedValue([])
    vi.mocked(dashboardApi.getQuickStats).mockResolvedValue(
      {} as Awaited<ReturnType<typeof dashboardApi.getQuickStats>>
    )
    vi.mocked(dashboardApi.getActivity).mockResolvedValue([])
  })

  it('operatorul vede tabloul lui, fără cereri pentru tabloul fermei', async () => {
    vi.mocked(useHasPermission).mockReturnValue(false)
    vi.mocked(profileApi.get).mockResolvedValue(profile('own'))
    renderWithProviders(<DashboardPage />, { route: '/' })

    // până vine profilul, nu se alege niciun tablou
    expect(screen.getByLabelText('Se încarcă tabloul de bord')).toBeInTheDocument()
    expect(await screen.findByText('Panoul tău de tură')).toBeInTheDocument()
    await waitFor(() => expect(fieldOperationsApi.getAll).toHaveBeenCalled())
    expect(dashboardCalls()).toBe(0)
  })

  it('managerul cu dashboard:read primește indicatorii fermei', async () => {
    vi.mocked(useHasPermission).mockImplementation((p: string) => p === 'dashboard:read')
    vi.mocked(profileApi.get).mockResolvedValue(profile('all'))
    renderWithProviders(<DashboardPage />, { route: '/' })

    await waitFor(() => expect(dashboardCalls()).toBe(3))
    expect(screen.queryByText('Panoul tău de tură')).not.toBeInTheDocument()
  })

  it('fără dashboard:read, tabloul fermei nu face cereri', async () => {
    vi.mocked(useHasPermission).mockReturnValue(false)
    vi.mocked(profileApi.get).mockResolvedValue(profile('all'))
    renderWithProviders(<DashboardPage />, { route: '/' })

    expect(await screen.findByText(/nu include tabloul de bord/)).toBeInTheDocument()
    expect(screen.queryByText('Statistici rapide')).not.toBeInTheDocument()
    expect(dashboardCalls()).toBe(0)
  })
})
