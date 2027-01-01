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
import type { Crop, CropVariety, CropVarietyKind, CropVarietyPayload } from '../../../api/crops.api'
import { useCreateCropVariety, useUpdateCropVariety } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { VARIETY_KIND_LABEL } from './cropFormat'

type CropVarietyDialogProps = {
  open: boolean
  variety: CropVariety | null
  crops: Crop[]
  /** Cultura propusă la adăugare (filtrul curent din pagină). */
  defaultCropId?: number
  onClose: () => void
}

export default function CropVarietyDialog(props: CropVarietyDialogProps) {
  return (
    <Dialog open={props.open} onClose={props.onClose} fullWidth maxWidth="sm">
      {props.open && <CropVarietyForm {...props} />}
    </Dialog>
  )
}

function CropVarietyForm({ variety, crops, defaultCropId, onClose }: CropVarietyDialogProps) {
  const show = useNotificationStore((state) => state.show)
  const create = useCreateCropVariety()
  const update = useUpdateCropVariety()
  const [cropId, setCropId] = useState(
    String(variety?.crop_id ?? defaultCropId ?? crops[0]?.id ?? '')
  )
  const [name, setName] = useState(variety?.name ?? '')
  const [kind, setKind] = useState<CropVarietyKind>(variety?.kind ?? 'hybrid')
  const [producer, setProducer] = useState(variety?.producer ?? '')
  const [maturity, setMaturity] = useState(variety?.maturity_group ?? '')
  const [notes, setNotes] = useState(variety?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const pending = create.isPending || update.isPending

  const submit = () => {
    if (!cropId || !name.trim()) {
      setError('Cultura și numele sunt obligatorii.')
      return
    }
    setError(null)
    const payload: CropVarietyPayload = {
      name: name.trim(),
      kind,
      producer: producer.trim(),
      maturity_group: maturity.trim(),
      notes,
    }
    const options = {
      onSuccess: () => {
        show(variety ? 'Modificările au fost salvate.' : `${name.trim()} a fost adăugat.`, 'success')
        onClose()
      },
      onError: (mutationError: unknown) =>
        setError(getApiErrorMessage(mutationError, 'Nu am putut salva.')),
    }
    if (variety) {
      update.mutate({ id: variety.id, payload: { ...payload, archived: variety.archived } }, options)
    } else {
      create.mutate({ ...payload, crop_id: Number(cropId) }, options)
    }
  }

  return (
    <>
      <DialogTitle>{variety ? 'Editează hibridul sau soiul' : 'Hibrid sau soi nou'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              select
              label="Cultură"
              value={cropId}
              onChange={(event) => setCropId(event.target.value)}
              size="small"
              fullWidth
              disabled={Boolean(variety)}
              helperText={variety ? 'Cultura nu se mai schimbă după adăugare' : undefined}
            >
              {crops.map((crop) => (
                <MenuItem key={crop.id} value={String(crop.id)}>
                  {crop.name}
                </MenuItem>
              ))}
            </TextField>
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
          <TextField
            label="Nume"
            value={name}
            onChange={(event) => setName(event.target.value)}
            size="small"
            fullWidth
            autoFocus={!variety}
          />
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
