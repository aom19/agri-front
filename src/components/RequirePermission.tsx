import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'
import { usePermissions } from '../hooks/usePermissions'
import { useProfile } from '../hooks/useProfile'
import { useAuthStore } from '../store/auth.store'

type Props = {
  permission: string
  /** Pagina arată activitatea întregii ferme, deci nu e pentru rolurile care văd doar lucrările lor. */
  allData?: boolean
  children: ReactNode
}

/**
 * Wraps a route and redirects to /403 if the authenticated user
 * does not hold the required permission.
 * Shows a loader while permissions are being fetched.
 */
export function RequirePermission({ permission, allData = false, children }: Props) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)
  const { data: permissions, isPending } = usePermissions()
  const { data: profile, isPending: profilePending } = useProfile()

  // Wait until auth bootstrap completes and permissions query resolves.
  if (!initialized || (accessToken && (isPending || (allData && profilePending)))) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 200 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }

  const hasPermission = permissions?.some((p) => p.name === permission) ?? false
  if (!hasPermission || (allData && profile?.data_scope !== 'all')) {
    return <Navigate to="/403" replace />
  }

  return <>{children}</>
}
