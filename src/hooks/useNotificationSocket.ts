import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../store/auth.store'
import { NOTIFICATIONS_KEY } from './useNotifications'
import { FIELD_OPERATIONS_KEY } from './useFieldOperations'
import {
  DASHBOARD_ACTIVITY_KEY,
  DASHBOARD_CARDS_KEY,
  DASHBOARD_QUICK_STATS_KEY,
} from './useDashboardCards'

// /ws trece prin proxy-ul Vite spre API, ca restul cererilor (vezi vite.config.ts).
const WS_BASE = window.location.origin.replace(/^http/, 'ws')

/** Notificările care schimbă lucrările cuiva: alocată, scoasă, mutată, pornită, finalizată etc. */
function isOperationNotification(type: unknown): boolean {
  return (
    typeof type === 'string' &&
    (type.startsWith('operation_') || type === 'work_session_auto_closed')
  )
}

/**
 * La o notificare se reîncarcă lista de notificări; dacă e despre lucrări, și lucrările și
 * tabloul de bord (T102), ca operatorul să vadă lucrarea nouă fără să reîncarce pagina.
 */
export function refreshAfterNotification(queryClient: QueryClient, raw: unknown) {
  queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
  // serverul trimite notificarea utilizatorului: { id, user_id, notification: { type, ... } }
  let type: unknown
  try {
    const message = typeof raw === 'string' ? JSON.parse(raw) : undefined
    type = message?.notification?.type
  } catch {
    return
  }
  if (!isOperationNotification(type)) return
  for (const queryKey of [
    FIELD_OPERATIONS_KEY,
    DASHBOARD_CARDS_KEY,
    DASHBOARD_QUICK_STATS_KEY,
    DASHBOARD_ACTIVITY_KEY,
  ]) {
    queryClient.invalidateQueries({ queryKey })
  }
}

export function useNotificationSocket() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const queryClient = useQueryClient()
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!accessToken) return

    const url = `${WS_BASE}/ws/notifications?token=${accessToken}`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onmessage = (event: MessageEvent) => {
      refreshAfterNotification(queryClient, event.data)
    }

    ws.onclose = () => {
      wsRef.current = null
    }

    return () => {
      ws.close()
      wsRef.current = null
    }
  }, [accessToken, queryClient])
}
