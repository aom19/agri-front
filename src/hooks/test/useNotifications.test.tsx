import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
import { AxiosError, type AxiosResponse } from 'axios'
import { refreshSession } from '../../api/session'
import { useAuthStore } from '../../store/auth.store'
import { useNotificationSocket } from '../useNotificationSocket'
import { FIELD_OPERATIONS_KEY } from '../useFieldOperations'
import {
  DASHBOARD_ACTIVITY_KEY,
  DASHBOARD_CARDS_KEY,
  DASHBOARD_QUICK_STATS_KEY,
} from '../useDashboardCards'

vi.mock('../../api/notifications.api')
vi.mock('../../api/session')

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: unknown) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  close = vi.fn()
  url: string
  protocols: string[]
  constructor(url: string, protocols: string[]) {
    this.url = url
    this.protocols = protocols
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
    // tokenul nu apare în adresă, care ajunge în jurnalul serverului (T147)
    expect(socket.url).toMatch(/\/ws\/notifications$/)
    expect(socket.protocols).toEqual(['bearer', 'token'])
    act(() => socket.onmessage?.({}))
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

  // T119: conexiunea se reface singură, iar pagina află ce s-a schimbat între timp
  describe('reconectarea', () => {
    const sockets = FakeWebSocket
    const last = () => sockets.instances[sockets.instances.length - 1]
    const drop = (code = 1006) => act(() => last().onclose?.({ code }))
    const open = () => act(() => last().onopen?.())
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
    const gapKeys = [
      NOTIFICATIONS_KEY,
      FIELD_OPERATIONS_KEY,
      DASHBOARD_CARDS_KEY,
      DASHBOARD_QUICK_STATS_KEY,
      DASHBOARD_ACTIVITY_KEY,
    ]

    function setup() {
      const queryClient = createTestQueryClient()
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
      const { unmount } = renderHook(() => useNotificationSocket(), {
        wrapper: createWrapper({ queryClient }),
      })
      open()
      return { invalidate, unmount }
    }

    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })

    it('încearcă din nou, cu pauze până la 30 s, apoi reîncarcă lucrările', () => {
      const { invalidate } = setup()
      expect(invalidate).not.toHaveBeenCalled()

      for (const [attempt, delay] of [1, 2, 4, 8, 16, 30, 30].entries()) {
        drop()
        wait(delay * 1000 - 1)
        expect(sockets.instances).toHaveLength(attempt + 1)
        wait(1)
        expect(sockets.instances).toHaveLength(attempt + 2)
      }
      expect(invalidate).not.toHaveBeenCalled()
      open()
      expect(invalidatedKeys(invalidate)).toEqual(gapKeys)

      // după o conexiune reușită, pauza pornește iar de la o secundă
      drop()
      wait(1000)
      expect(sockets.instances).toHaveLength(9)
    })

    it('se reconectează imediat ce revine semnalul sau utilizatorul la pagină', () => {
      const { invalidate } = setup()
      // conexiunea pare deschisă, dar a murit odată cu semnalul
      const stale = last()
      act(() => window.dispatchEvent(new Event('online')))
      expect(sockets.instances).toHaveLength(2)
      expect(stale.close).toHaveBeenCalled()
      open()
      expect(invalidatedKeys(invalidate)).toEqual(gapKeys)

      // cu conexiunea deschisă, întoarcerea la pagină nu schimbă nimic
      act(() => document.dispatchEvent(new Event('visibilitychange')))
      expect(sockets.instances).toHaveLength(2)
      drop()
      act(() => document.dispatchEvent(new Event('visibilitychange')))
      expect(sockets.instances).toHaveLength(3)
      // încercarea programată a fost înlocuită, nu dublată
      wait(60_000)
      expect(sockets.instances).toHaveLength(3)
    })

    it('cu tokenul reînnoit se conectează din nou și recuperează ce a pierdut', () => {
      const { invalidate } = setup()
      drop()
      act(() => useAuthStore.setState({ accessToken: 'nou' }))
      expect(last().protocols).toEqual(['bearer', 'nou'])
      wait(60_000)
      expect(sockets.instances).toHaveLength(2)
      open()
      expect(invalidatedKeys(invalidate)).toEqual(gapKeys)

      // reînnoirea obișnuită, fără pană, nu reîncarcă nimic
      invalidate.mockClear()
      act(() => useAuthStore.setState({ accessToken: 'nou2' }))
      open()
      expect(invalidate).not.toHaveBeenCalled()
    })

    // T147: într-o filă din fundal nimic altceva nu reînnoiește sesiunea
    describe('cu tokenul refuzat de server', () => {
      const rejected = () =>
        new AxiosError('x', '401', undefined, null, { status: 401 } as AxiosResponse)
      const settle = () => act(async () => {})

      it('reînnoiește sesiunea, se conectează cu tokenul nou și recuperează ce a pierdut', async () => {
        const { invalidate } = setup()
        vi.mocked(refreshSession).mockImplementation(async () => {
          useAuthStore.setState({ accessToken: 'nou' })
          return 'nou'
        })
        drop(4401)
        await settle()
        expect(refreshSession).toHaveBeenCalledTimes(1)
        expect(sockets.instances).toHaveLength(2)
        expect(last().protocols).toEqual(['bearer', 'nou'])
        open()
        expect(invalidatedKeys(invalidate)).toEqual(gapKeys)

        // tokenul nou, refuzat imediat: se oprește, nu reînnoiește la nesfârșit
        drop(4401)
        await settle()
        wait(120_000)
        expect(refreshSession).toHaveBeenCalledTimes(1)
        expect(sockets.instances).toHaveLength(2)
      })

      it('se oprește când sesiunea nu mai poate fi reînnoită', async () => {
        setup()
        vi.mocked(refreshSession).mockRejectedValue(rejected())
        drop(4401)
        await settle()
        act(() => window.dispatchEvent(new Event('online')))
        wait(120_000)
        expect(refreshSession).toHaveBeenCalledTimes(1)
        expect(sockets.instances).toHaveLength(1)
      })

      it('fără semnal la reînnoire, mai încearcă după o pauză', async () => {
        setup()
        act(() => useAuthStore.setState({ refreshToken: 'r' }))
        vi.mocked(refreshSession).mockRejectedValue(new AxiosError('Network Error'))
        drop(4401)
        await settle()
        expect(sockets.instances).toHaveLength(1)
        wait(1000)
        expect(sockets.instances).toHaveLength(2)
        drop(4401)
        await settle()
        expect(refreshSession).toHaveBeenCalledTimes(2)
      })
    })

    it('nu mai încearcă după închiderea sesiunii pe server sau după ieșirea din cont', () => {
      const { unmount } = setup()
      drop(1008)
      act(() => window.dispatchEvent(new Event('online')))
      act(() => document.dispatchEvent(new Event('visibilitychange')))
      wait(120_000)
      expect(sockets.instances).toHaveLength(1)

      act(() => useAuthStore.setState({ accessToken: 'alta-sesiune' }))
      expect(sockets.instances).toHaveLength(2)
      drop()
      act(() => useAuthStore.getState().logout())
      wait(120_000)
      unmount()
      act(() => window.dispatchEvent(new Event('online')))
      expect(sockets.instances).toHaveLength(2)
    })
  })

  it('useNotificationSocket nu se conectează fără token', () => {
    setAuth(null)
    renderHook(() => useNotificationSocket(), { wrapper: createWrapper() })
    expect(FakeWebSocket.instances).toHaveLength(0)
  })
})
