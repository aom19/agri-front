import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { FieldCrop, FieldCropClosePayload } from '../../../api/crops.api'
import { useCloseFieldCrop, useFieldCropWorks } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { toIsoDate } from '../../../utils/dateFormat'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import CropWorksList from './CropWorksList'
import { datesBeforePlanting, formatNumber, toOptionalNumber } from './cropFormat'

type CloseFieldCropDialogProps = {
  item: FieldCrop | null
  onClose: () => void
}

export default function CloseFieldCropDialog({ item, onClose }: CloseFieldCropDialogProps) {
  return (
    <Dialog open={Boolean(item)} onClose={onClose} fullWidth maxWidth="sm">
      {item && <CloseFieldCropForm item={item} onClose={onClose} />}
    </Dialog>
  )
}

function CloseFieldCropForm({ item, onClose }: { item: FieldCrop; onClose: () => void }) {
  const show = useNotificationStore((state) => state.show)
  const close = useCloseFieldCrop()
  const today = toIsoDate(new Date())
  const [status, setStatus] = useState<FieldCropClosePayload['status']>('closed')
  const [closedAt, setClosedAt] = useState(item.harvested_at ?? today)
  const [production, setProduction] = useState(
    item.production_total != null ? String(item.production_total) : ''
  )
  const [notes, setNotes] = useState(item.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  // dacă lista nu s-a încărcat, API-ul refuză închiderea cu lista lucrărilor
  const { data: works } = useFieldCropWorks(item.id)
  const startedWorks = (works ?? []).filter((work) => work.status === 'in_progress')
  const plannedWorks = (works ?? []).filter((work) => work.status === 'planned')
  const [openWorks, setOpenWorks] = useState<FieldCropClosePayload['open_works'] | ''>('')
  const compromised = status === 'compromised'
  const recorded = item.harvest_recorded_quantity ?? 0
  const recordedText = `${formatNumber(recorded, 3)} ${item.yield_unit}`

  const submit = () => {
    if (!closedAt) {
      setError('Data închiderii este obligatorie.')
      return
    }
    const dateError = datesBeforePlanting(item.planted_at, { închiderii: closedAt })
    if (dateError) {
      setError(dateError)
      return
    }
    const parsedProduction = compromised ? 0 : toOptionalNumber(production)
    if (parsedProduction != null && (Number.isNaN(parsedProduction) || parsedProduction < 0)) {
      setError('Producția trebuie să fie un număr pozitiv.')
      return
    }
    if (compromised && !notes.trim()) {
      setError('La o cultură compromisă, scrie ce s-a întâmplat.')
      return
    }
    if (plannedWorks.length > 0 && !openWorks) {
      setError('Alege ce se întâmplă cu lucrările planificate.')
      return
    }
    setError(null)
    close.mutate(
      {
        id: item.id,
        payload: {
          status,
          closed_at: closedAt,
          production_total: parsedProduction,
          notes: notes.trim() || null,
          ...(plannedWorks.length > 0 && openWorks ? { open_works: openWorks } : {}),
        },
      },
      {
        onSuccess: (closed) => {
          const canceled = closed.canceled_works?.length ?? 0
          const canceledText =
            canceled === 0
              ? ''
              : canceled === 1
                ? ' O lucrare planificată a fost anulată.'
                : ` ${canceled} lucrări planificate au fost anulate.`
          show(
            (compromised
              ? `Cultura a fost închisă ca fiind compromisă.${recorded > 0 ? ` ${recordedText} au ieșit din stoc.` : ''}`
              : 'Cultura a fost închisă. Lucrările noi de pe teren nu mai merg la ea.') +
              canceledText,
            'success'
          )
          onClose()
        },
        onError: (mutationError: unknown) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut închide cultura.')),
      }
    )
  }

  return (
    <>
      <DialogTitle>
        Închide {item.crop_name} · {item.field_name}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <RadioGroup
            row
            value={status}
            onChange={(event) => setStatus(event.target.value as FieldCropClosePayload['status'])}
          >
            <FormControlLabel value="closed" control={<Radio size="small" />} label="Recoltată" />
            <FormControlLabel
              value="compromised"
              control={<Radio size="small" />}
              label="Compromisă"
            />
          </RadioGroup>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              label="Data închiderii"
              type="date"
              value={closedAt}
              onChange={(event) => setClosedAt(event.target.value)}
              size="small"
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label={`Producție totală (${item.yield_unit})`}
              value={compromised ? '0' : production}
              onChange={(event) => setProduction(event.target.value)}
              size="small"
              fullWidth
              disabled={compromised}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              helperText={compromised ? 'O cultură compromisă nu are producție' : undefined}
            />
          </Stack>
          <TextField
            label={compromised ? 'Ce s-a întâmplat (obligatoriu)' : 'Observații'}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            size="small"
            fullWidth
            multiline
            minRows={2}
          />
          <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
            După închidere, lucrările noi de pe acest teren nu mai merg la această cultură.
            Producția se poate înregistra în stoc și după închidere.
          </Typography>
          {startedWorks.length > 0 && (
            <Alert severity="error">
              Cultura are lucrări în lucru. Finalizează-le, apoi închide cultura:
              <CropWorksList works={startedWorks} />
            </Alert>
          )}
          {startedWorks.length === 0 && plannedWorks.length > 0 && (
            <Alert severity="warning">
              Cultura are lucrări planificate:
              <CropWorksList works={plannedWorks} />
              <RadioGroup
                value={openWorks}
                onChange={(event) =>
                  setOpenWorks(event.target.value as FieldCropClosePayload['open_works'])
                }
                sx={{ mt: 0.5 }}
              >
                <FormControlLabel
                  value="cancel"
                  control={<Radio size="small" />}
                  label="Anulează-le"
                />
                <FormControlLabel
                  value="keep"
                  control={<Radio size="small" />}
                  label="Păstrează-le, se fac după închidere (ex. balotatul paielor)"
                />
              </RadioGroup>
            </Alert>
          )}
          {compromised && recorded > 0 && (
            <Alert severity="warning">
              Recolta înregistrată ({recordedText}) va fi scoasă din stoc.
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={close.isPending}>
          Renunță
        </Button>
        <Button
          variant="contained"
          color={compromised ? 'warning' : 'primary'}
          onClick={submit}
          disabled={close.isPending || startedWorks.length > 0}
        >
          {close.isPending ? 'Se salvează...' : 'Închide cultura'}
        </Button>
      </DialogActions>
    </>
  )
}
