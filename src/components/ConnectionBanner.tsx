import { useEffect } from 'react'
import { Alert } from '@mui/material'
import { CloudOffOutlined, CloudSyncOutlined } from '@mui/icons-material'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../api/axios'
import { useConnectionStore } from '../store/connection.store'
import { useOfflineActionsStore } from '../store/offlineActions.store'
import { flushOfflineActions } from '../offline/offlineActions'

const RETRY_MS = 20_000

/**
 * Banda „Fără conexiune” (T71) și trimiterea acțiunilor păstrate pe telefon: la revenirea
 * semnalului, la pornirea aplicației și, cât timp mai e ceva de trimis, la fiecare 20 de secunde.
 */
export default function ConnectionBanner() {
  const online = useConnectionStore((s) => s.online)
  const setOnline = useConnectionStore((s) => s.setOnline)
  const pending = useOfflineActionsStore((s) => s.items.length)
  const queryClient = useQueryClient()

  useEffect(() => {
    const goOnline = () => {
      setOnline(true)
      void flushOfflineActions(queryClient)
    }
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [queryClient, setOnline])

  useEffect(() => {
    if (pending === 0 && online) return
    const tick = () => {
      if (pending > 0) void flushOfflineActions(queryClient)
      // fără nimic de trimis, o cerere mică arată când a revenit semnalul
      else void api.get('/health').catch(() => undefined)
    }
    if (pending > 0 && online) tick()
    const timer = window.setInterval(tick, RETRY_MS)
    return () => window.clearInterval(timer)
  }, [pending, online, queryClient])

  if (online && pending === 0) return null
  const waiting =
    pending === 1 ? '1 acțiune așteaptă' : pending > 1 ? `${pending} acțiuni așteaptă` : null
  return (
    <Alert
      severity={online ? 'info' : 'warning'}
      icon={online ? <CloudSyncOutlined /> : <CloudOffOutlined />}
      role="status"
      sx={{ borderRadius: 0, position: 'sticky', top: 0, zIndex: (theme) => theme.zIndex.appBar }}
    >
      {online
        ? `Se trimit acțiunile salvate pe telefon${waiting ? ` (${waiting})` : ''}…`
        : `Fără conexiune. Rămâi conectat: „Încep”, „Opresc pentru azi” și „Am terminat” se salvează pe telefon, cu ora apăsării, și se trimit când revine semnalul.${waiting ? ` ${waiting}.` : ''}`}
    </Alert>
  )
}
