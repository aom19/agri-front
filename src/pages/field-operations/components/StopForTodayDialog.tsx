import { useState } from 'react'
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Slider,
  Stack,
  Typography,
} from '@mui/material'
import type { FieldOperation } from '../../../api/fieldOperation.api'
import { useStopFieldOperation } from '../../../hooks/useFieldOperations'
import { isQueued, offlineLabel, QUEUED_MESSAGE } from '../../../offline/offlineActions'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'

type Props = {
  open: boolean
  operation: FieldOperation
  onClose: () => void
}

/** Cel mai mic pas de 10% care nu scade sub progresul de până acum. */
function firstStep(progress: number) {
  return Math.min(90, Math.ceil(progress / 10) * 10)
}

/**
 * „Opresc pentru azi” (T60): operatorul alege aproximativ cât e gata din lucrare, din 10 în 10%.
 * Lucrarea rămâne în lucru; suprafața realizată = procent × suprafața planificată.
 */
export default function StopForTodayDialog({ open, operation, onClose }: Props) {
  if (!open) return null
  return <StopForTodayForm operation={operation} onClose={onClose} />
}

function StopForTodayForm({ operation, onClose }: Omit<Props, 'open'>) {
  const show = useNotificationStore((s) => s.show)
  const stop = useStopFieldOperation()
  const previous = operation.progress_percent ?? 0
  const min = firstStep(previous)
  const [progress, setProgress] = useState(Math.min(90, min + 10))
  const area = operation.area_planned_ha

  const submit = () => {
    stop.mutate(
      { id: operation.id, progress, label: offlineLabel('Opresc pentru azi', operation) },
      {
        onSuccess: (result) => {
          if (isQueued(result)) show(QUEUED_MESSAGE, 'warning')
          else show(`Ai oprit pentru azi. Lucrarea e gata ${progress}%.`, 'success')
          onClose()
        },
        onError: (error) => show(getApiErrorMessage(error, 'Nu am putut opri lucrul.'), 'error'),
      }
    )
  }

  return (
    <Dialog open onClose={stop.isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 900 }}>Opresc pentru azi</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
            Cât e gata din toată lucrarea, aproximativ? Mâine continui de aici.
          </Typography>
          <Typography
            aria-live="polite"
            sx={{ fontWeight: 900, fontSize: '2.4rem', textAlign: 'center', color: '#123524' }}
          >
            {progress}%
          </Typography>
          <Slider
            aria-label="Cât e gata din lucrare"
            value={progress}
            onChange={(_, value) => setProgress(value as number)}
            min={min}
            max={90}
            step={10}
            marks
            valueLabelDisplay="auto"
            valueLabelFormat={(value) => `${value}%`}
            disabled={stop.isPending}
          />
          {area != null && area > 0 && (
            <Typography sx={{ textAlign: 'center', fontSize: '0.9rem' }}>
              ≈ {((area * progress) / 100).toLocaleString('ro-RO', { maximumFractionDigits: 2 })} ha
              din {area.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} ha
            </Typography>
          )}
          {previous > 0 && (
            <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem', textAlign: 'center' }}>
              Seara trecută: {previous}%. Dacă e gata toată, folosește „Am terminat”.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={stop.isPending}>
          Anulează
        </Button>
        <Button variant="contained" onClick={submit} disabled={stop.isPending}>
          {stop.isPending ? <CircularProgress size={20} /> : 'Opresc pentru azi'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
