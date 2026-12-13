import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { refreshSession } from '../api/session'
import { isSessionRejected } from '../api/network'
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
  if (isOperationNotification(type)) refreshOperations(queryClient)
}

/** Reîncarcă lucrările și tabloul de bord. */
function refreshOperations(queryClient: QueryClient) {
  for (const queryKey of [
    FIELD_OPERATIONS_KEY,
    DASHBOARD_CARDS_KEY,
    DASHBOARD_QUICK_STATS_KEY,
    DASHBOARD_ACTIVITY_KEY,
  ]) {
    queryClient.invalidateQueries({ queryKey })
  }
}

/** Serverul a închis sesiunea contului (T115): tokenul e revocat, deci nu se mai încearcă cu el. */
const SESSION_REVOKED = 1008
/** Serverul a refuzat tokenul, expirat sau revocat (T147): se reînnoiește sesiunea, nu se reîncearcă. */
const TOKEN_REJECTED = 4401
/** Un token abia reînnoit și tot refuzat nu se mai reînnoiește: altfel ar fi o buclă. */
const REFRESH_PAUSE_MS = 60_000
const FIRST_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000

/**
 * Ține deschisă conexiunea de notificări live. Când pică (semnal slab, server repornit), o reface
 * cu pauze tot mai lungi sau imediat ce revine semnalul ori utilizatorul se întoarce la pagină, apoi
 * reîncarcă ce s-a putut schimba între timp (T119).
 *
 * Cu un token refuzat de server, reînnoiește sesiunea, iar tokenul nou pornește altă conexiune; dacă
 * sesiunea nu mai poate fi reînnoită, se oprește (T147). Nu se bazează pe verificarea notificărilor
 * de la 30 de secunde, care nu rulează într-o filă din fundal.
 */
export function useNotificationSocket(enabled = true) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const queryClient = useQueryClient()
  // rămâne și când se schimbă tokenul: și atunci s-au putut pierde notificări
  const missedRef = useRef(false)
  const refreshedAtRef = useRef<number | null>(null)

  useEffect(() => {
    if (!accessToken || !enabled) {
      missedRef.current = false
      return
    }

    let ws: WebSocket | null = null
    let retryTimer: number | undefined
    let retryDelay = FIRST_RETRY_MS
    // serverul a închis sesiunea: nu se mai încearcă până la alt token
    let revoked = false
    let active = true

    const disconnect = () => {
      window.clearTimeout(retryTimer)
      if (!ws) return
      ws.onopen = ws.onmessage = ws.onclose = null
      ws.close()
      ws = null
    }

    const connect = () => {
      disconnect()
      // tokenul merge în antet, ca subprotocol: în adresă ar ajunge în jurnalul serverului (T147)
      ws = new WebSocket(`${WS_BASE}/ws/notifications`, ['bearer', accessToken])
      ws.onopen = () => {
        retryDelay = FIRST_RETRY_MS
        if (!missedRef.current) return
        missedRef.current = false
        queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
        refreshOperations(queryClient)
      }
      ws.onmessage = (event: MessageEvent) => {
        refreshAfterNotification(queryClient, event.data)
      }
      ws.onclose = (event: CloseEvent) => {
        ws = null
        missedRef.current = true
        if (event.code === SESSION_REVOKED) {
          revoked = true
          return
        }
        if (event.code === TOKEN_REJECTED) renewSession()
        else scheduleRetry()
      }
    }

    const scheduleRetry = () => {
      window.clearTimeout(retryTimer)
      retryTimer = window.setTimeout(connect, retryDelay)
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS)
    }

    const renewSession = () => {
      const refreshedAt = refreshedAtRef.current
      if (refreshedAt !== null && Date.now() - refreshedAt < REFRESH_PAUSE_MS) {
        revoked = true
        return
      }
      refreshSession().then(
        () => {
          // tokenul nou reia efectul, cu altă conexiune
          refreshedAtRef.current = Date.now()
        },
        (error) => {
          if (!active) return
          // fără semnal sau cu serverul căzut sesiunea rămâne, deci se mai încearcă
          if (isSessionRejected(error) || !useAuthStore.getState().refreshToken) revoked = true
          else scheduleRetry()
        }
      )
    }

    // după o pană de semnal conexiunea veche poate părea deschisă, deși nu mai primește nimic
    const onOnline = () => {
      if (revoked) return
      missedRef.current = true
      retryDelay = FIRST_RETRY_MS
      connect()
    }
    // pe telefon, cu ecranul stins, pauzele dintre încercări se lungesc mult
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !ws && !revoked) connect()
    }

    connect()
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
      disconnect()
    }
  }, [accessToken, enabled, queryClient])
}
