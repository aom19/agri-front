import { Alert, Typography } from '@mui/material'
import type { WorkCheck } from '../../../api/fieldOperation.api'

/** Avertismente care nu blochează: ordinea lucrărilor, timpul de pauză, rotația culturilor. */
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
