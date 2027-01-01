import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material'
import type { CropVariety, CropVarietyKind } from '../../../api/crops.api'
import { useUpdateCropVariety } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { VARIETY_KIND_LABEL } from './cropFormat'

type CropVarietyDialogProps = {
  /** Hibridul editat; null = fereastra e închisă. */
  variety: CropVariety | null
  onClose: () => void
}

/** Detaliile unui hibrid sau soi; adăugarea se face direct în lista culturii (QuickAddVariety). */
export default function CropVarietyDialog({ variety, onClose }: CropVarietyDialogProps) {
  return (
    <Dialog open={Boolean(variety)} onClose={onClose} fullWidth maxWidth="sm">
      {variety && <CropVarietyForm variety={variety} onClose={onClose} />}
    </Dialog>
  )
}

function CropVarietyForm({ variety, onClose }: { variety: CropVariety; onClose: () => void }) {
  const show = useNotificationStore((state) => state.show)
  const update = useUpdateCropVariety()
  const [name, setName] = useState(variety.name)
  const [kind, setKind] = useState<CropVarietyKind>(variety.kind)
  const [producer, setProducer] = useState(variety.producer)
  const [maturity, setMaturity] = useState(variety.maturity_group)
  const [notes, setNotes] = useState(variety.notes)
  const [error, setError] = useState<string | null>(null)
  const pending = update.isPending

  const submit = () => {
    if (!name.trim()) {
      setError('Numele este obligatoriu.')
      return
    }
    setError(null)
    update.mutate(
      {
        id: variety.id,
        payload: {
          name: name.trim(),
          kind,
          producer: producer.trim(),
          maturity_group: maturity.trim(),
          notes,
          archived: variety.archived,
        },
      },
      {
        onSuccess: () => {
          show('Modificările au fost salvate.', 'success')
          onClose()
        },
        onError: (mutationError: unknown) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut salva.')),
      }
    )
  }

  return (
    <>
      <DialogTitle>{`Editează ${variety.name} (${variety.crop_name})`}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              label="Nume"
              value={name}
              onChange={(event) => setName(event.target.value)}
              size="small"
              fullWidth
            />
            <TextField
              select
              label="Fel"
              value={kind}
              onChange={(event) => setKind(event.target.value as CropVarietyKind)}
              size="small"
              sx={{ minWidth: 140 }}
            >
              {(Object.keys(VARIETY_KIND_LABEL) as CropVarietyKind[]).map((value) => (
                <MenuItem key={value} value={value}>
                  {VARIETY_KIND_LABEL[value]}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              label="Producător"
              value={producer}
              onChange={(event) => setProducer(event.target.value)}
              size="small"
              fullWidth
            />
            <TextField
              label="Grupă de maturitate"
              value={maturity}
              onChange={(event) => setMaturity(event.target.value)}
              size="small"
              fullWidth
              placeholder="timpuriu, FAO 350..."
            />
          </Stack>
          <TextField
            label="Observații"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            size="small"
            fullWidth
            multiline
            minRows={2}
            placeholder="Ce îl deosebește: tratamente, densitate, pregătirea solului..."
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={pending}>
          Renunță
        </Button>
        <Button variant="contained" onClick={submit} disabled={pending}>
          {pending ? 'Se salvează...' : 'Salvează'}
        </Button>
      </DialogActions>
    </>
  )
}
