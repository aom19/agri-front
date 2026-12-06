import { useEffect, useState } from 'react'
import { Box, Card, LinearProgress, Stack, Typography } from '@mui/material'
import { CheckCircleOutlined, RadioButtonUncheckedOutlined } from '@mui/icons-material'
import type { CreateAiAnalysisPayload } from '../../../../api/aiAnalysis.api'
import { PROGRESS_STEPS, typeLabel } from './aiAnalysis.helpers'

type Props = { payload: CreateAiAnalysisPayload | undefined; startedAt: number }

/**
 * Generarea în curs (T65): pașii estimați după timpul scurs, fiindcă API-ul răspunde o singură
 * dată, la final. Se vede și după ce utilizatorul revine pe tab.
 */
export default function AnalysisProgress({ payload, startedAt }: Props) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.round((now - startedAt) / 1000))
  const current = PROGRESS_STEPS.reduce((index, step, i) => (seconds >= step.from ? i : index), 0)

  return (
    <Card component="section" aria-label="Analiza se generează" aria-live="polite" sx={{ p: 2.5 }}>
      <Typography sx={{ fontWeight: 700 }}>
        Se generează analiza{payload ? `: ${typeLabel(payload.analysis_type).toLowerCase()}` : ''}
      </Typography>
      <Typography sx={{ fontSize: '0.82rem', color: 'text.secondary', mb: 1.5 }}>
        Durează până la 2 minute ({seconds} s până acum). Poți folosi restul aplicației între timp.
      </Typography>
      <LinearProgress sx={{ mb: 1.5 }} />
      <Stack spacing={0.75}>
        {PROGRESS_STEPS.map((step, index) => (
          <Stack key={step.label} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box
              sx={{ display: 'flex', color: index < current ? 'success.main' : 'text.disabled' }}
            >
              {index < current ? (
                <CheckCircleOutlined fontSize="small" />
              ) : (
                <RadioButtonUncheckedOutlined fontSize="small" />
              )}
            </Box>
            <Typography
              sx={{
                fontSize: '0.9rem',
                fontWeight: index === current ? 700 : 400,
                color: index > current ? 'text.secondary' : 'text.primary',
              }}
            >
              {step.label}
              {index === current ? '…' : ''}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Card>
  )
}
