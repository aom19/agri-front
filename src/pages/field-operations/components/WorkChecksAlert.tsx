import { Alert, Typography } from '@mui/material'
import type { WorkCheck } from '../../../api/fieldOperation.api'

/** Avertismente despre ordinea lucrărilor pe cultură; lucrarea se poate salva sau porni oricum. */
export default function WorkChecksAlert({ checks }: { checks?: WorkCheck[] }) {
  if (!checks?.length) return null
  return (
    <Alert severity="warning">
      {checks.map((check) => (
        <Typography key={check.code + check.message} sx={{ fontSize: '0.875rem' }}>
          {check.message}
        </Typography>
      ))}
    </Alert>
  )
}
