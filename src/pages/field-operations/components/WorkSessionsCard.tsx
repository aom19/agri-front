import { useState } from 'react'
import { EditOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import type { WorkSession } from '../../../api/fieldOperation.api'
import { useReviewWorkSession, useWorkSessions } from '../../../hooks/useFieldOperations'
import { useNotificationStore } from '../../../store/notification.store'
import { formatDate, formatTime } from '../../../utils/dateFormat'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { toDateTimeLocal, toIsoOrNull } from '../formState'
import { formatHours } from '../schedule'

type Props = {
  operationId: number
  /** Managerul corectează orele zilelor închise singure. */
  canReview: boolean
}

/** Zilele de lucru ale lucrării (T60): data, orele, cât era gata seara. */
export default function WorkSessionsCard({ operationId, canReview }: Props) {
  const { data: sessions } = useWorkSessions(operationId)
  const [editing, setEditing] = useState<WorkSession | null>(null)
  if (!sessions || sessions.length === 0) return null

  return (
    <Paper
      sx={{ p: 2.5, borderRadius: '24px', mb: 2.5 }}
      component="section"
      aria-label="Zile de lucru"
    >
      <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', mb: 1.5 }}>
        Zile de lucru ({sessions.length})
      </Typography>
      <Stack spacing={1}>
        {sessions.map((session, index) => (
          <Box
            key={session.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              gap: 1,
              alignItems: 'center',
              p: 1.25,
              borderRadius: '14px',
              bgcolor: session.needs_review ? '#fff7ed' : '#f5f8f5',
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: '0.9rem' }}>
                Ziua {index + 1} · {formatDate(session.started_at)}
              </Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.82rem' }}>
                {formatTime(session.started_at)} –{' '}
                {session.ended_at ? formatTime(session.ended_at) : 'acum'} ·{' '}
                {session.hours > 0 && session.hours < 1 / 60
                  ? 'sub 1 min'
                  : formatHours(session.hours)}
                {session.progress_percent != null ? ` · gata ${session.progress_percent}%` : ''}
              </Typography>
            </Box>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              {!session.ended_at && <Chip size="small" color="success" label="În curs" />}
              {session.needs_review && (
                <Tooltip title="S-a închis singură la sfârșitul programului. Verifică orele.">
                  <Chip size="small" color="warning" label="De verificat" />
                </Tooltip>
              )}
              {canReview && session.ended_at && (
                <Tooltip title="Corectează orele">
                  <IconButton
                    size="small"
                    aria-label={`Corectează ziua ${index + 1}`}
                    onClick={() => setEditing(session)}
                  >
                    <EditOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          </Box>
        ))}
      </Stack>
      {editing && (
        <ReviewSessionDialog
          operationId={operationId}
          session={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Paper>
  )
}

function ReviewSessionDialog({
  operationId,
  session,
  onClose,
}: {
  operationId: number
  session: WorkSession
  onClose: () => void
}) {
  const show = useNotificationStore((s) => s.show)
  const review = useReviewWorkSession()
  const [start, setStart] = useState(toDateTimeLocal(session.started_at))
  const [end, setEnd] = useState(toDateTimeLocal(session.ended_at))

  const submit = () => {
    const startedAt = toIsoOrNull(start)
    const endedAt = toIsoOrNull(end)
    if (!startedAt || !endedAt) {
      show('Completează începutul și sfârșitul.', 'warning')
      return
    }
    review.mutate(
      { id: operationId, sessionId: session.id, startedAt, endedAt },
      {
        onSuccess: () => {
          show('Ziua de lucru a fost corectată.', 'success')
          onClose()
        },
        onError: (error) =>
          show(getApiErrorMessage(error, 'Nu am putut corecta ziua de lucru.'), 'error'),
      }
    )
  }

  return (
    <Dialog open onClose={review.isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 900 }}>Corectează ziua de lucru</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {session.auto_closed && (
            <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
              Ziua s-a închis singură la sfârșitul programului. Pune ora la care s-a oprit de fapt.
            </Typography>
          )}
          <TextField
            label="Început"
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Sfârșit"
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={review.isPending}>
          Anulează
        </Button>
        <Button variant="contained" onClick={submit} disabled={review.isPending}>
          {review.isPending ? <CircularProgress size={20} /> : 'Salvează'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
