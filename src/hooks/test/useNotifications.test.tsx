import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { notificationsApi, type UserNotification } from '../../api/notifications.api'
import {
  createTestQueryClient,
  createWrapper,
  expectQueryData,
  expectQueryDisabled,
  invalidatedKeys,
  runMutation,
  setAuth,
} from '../../test/utils'
import {
  NOTIFICATIONS_KEY,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationCount,
  useNotifications,
} from '../useNotifications'
import { useNotificationSocket } from '../useNotificationSocket'
import { FIELD_OPERATIONS_KEY } from '../useFieldOperations'
import {
  DASHBOARD_ACTIVITY_KEY,
  DASHBOARD_CARDS_KEY,
  DASHBOARD_QUICK_STATS_KEY,
} from '../useDashboardCards'

vi.mock('../../api/notifications.api')

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  onmessage: ((event: unknown) => void) | null = null
  onclose: (() => void) | null = null
  close = vi.fn()
  url: string
  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
  }
}

describe('useNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    FakeWebSocket.instances = []
    vi.stubGlobal('WebSocket', FakeWebSocket)
  })

  it('încarcă notificările și numărul celor necitite', async () => {
    const items = [{ id: 1 } as UserNotification]
    vi.mocked(notificationsApi.getAll).mockResolvedValue(items)
    vi.mocked(notificationsApi.countUnread).mockResolvedValue({ count: 3 })
    await expectQueryData(() => useNotifications({ unread: true }), items)
    expect(notificationsApi.getAll).toHaveBeenCalledWith({ unread: true })
    await expectQueryData(() => useNotificationCount(), { count: 3 })
  })

  it('nu interoghează fără sesiune', () => {
    setAuth(null)
    expectQueryDisabled(() => useNotifications())
    expectQueryDisabled(() => useNotificationCount())
  })

  it('marcarea ca citită invalidează lista', async () => {
    vi.mocked(notificationsApi.markAsRead).mockResolvedValue(undefined)
    vi.mocked(notificationsApi.markAllAsRead).mockResolvedValue(undefined)
    const one = await runMutation(() => useMarkNotificationRead(), 4)
    expect(notificationsApi.markAsRead).toHaveBeenCalledWith(4)
    expect(invalidatedKeys(one.invalidate)).toEqual([NOTIFICATIONS_KEY])
    const all = await runMutation(() => useMarkAllNotificationsRead(), undefined)
    expect(notificationsApi.markAllAsRead).toHaveBeenCalled()
    expect(invalidatedKeys(all.invalidate)).toEqual([NOTIFICATIONS_KEY])
  })

  it('useNotificationSocket deschide un WebSocket cu token-ul și invalidează lista la mesaje', () => {
    const { unmount } = renderHook(() => useNotificationSocket(), { wrapper: createWrapper() })
    expect(FakeWebSocket.instances).toHaveLength(1)
    const socket = FakeWebSocket.instances[0]
    expect(socket.url).toContain('/ws/notifications?token=token')
    act(() => socket.onmessage?.({}))
    act(() => socket.onclose?.())
    unmount()
    expect(socket.close).toHaveBeenCalled()
  })

  // T102: tabloul operatorului arată lucrarea nouă fără reîncărcarea paginii
  it('useNotificationSocket reîncarcă lucrările și tabloul la notificările despre lucrări', () => {
    const queryClient = createTestQueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    renderHook(() => useNotificationSocket(), { wrapper: createWrapper({ queryClient }) })
    const socket = FakeWebSocket.instances[0]
    const send = (type: string) => {
      invalidate.mockClear()
      act(() =>
        socket.onmessage?.({
          data: JSON.stringify({ id: 9, user_id: 21, notification: { id: 1, type, title: 'x' } }),
        })
      )
      return invalidatedKeys(invalidate)
    }

    const operationKeys = [
      NOTIFICATIONS_KEY,
      FIELD_OPERATIONS_KEY,
      DASHBOARD_CARDS_KEY,
      DASHBOARD_QUICK_STATS_KEY,
      DASHBOARD_ACTIVITY_KEY,
    ]
    for (const type of [
      'operation_assigned',
      'operation_unassigned',
      'operation_rescheduled',
      'operation_deleted',
      'operation_started',
      'operation_completed',
      'work_session_auto_closed',
    ]) {
      expect(send(type), type).toEqual(operationKeys)
    }
    // stocul scăzut nu privește lucrările; un mesaj stricat reîncarcă doar notificările
    expect(send('stock_low')).toEqual([NOTIFICATIONS_KEY])
    invalidate.mockClear()
    act(() => socket.onmessage?.({ data: 'nu e json' }))
    expect(invalidatedKeys(invalidate)).toEqual([NOTIFICATIONS_KEY])
  })

  it('useNotificationSocket nu se conectează fără token', () => {
    setAuth(null)
    renderHook(() => useNotificationSocket(), { wrapper: createWrapper() })
    expect(FakeWebSocket.instances).toHaveLength(0)
  })
})
