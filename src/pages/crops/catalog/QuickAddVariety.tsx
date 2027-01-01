import { useState, type FormEvent } from 'react'
import { AddOutlined } from '@mui/icons-material'
import { Box, Button, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import type { Crop, CropVariety, CropVarietyKind } from '../../../api/crops.api'
import { useCreateCropVariety } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { VARIETY_KIND_LABEL } from '../components/cropFormat'

type QuickAddVarietyProps = {
  crop: Crop
  /** Felul obișnuit la cultura aleasă (grâul are soiuri, porumbul hibrizi). */
  defaultKind: CropVarietyKind
  onCreated: (variety: CropVariety) => void
}

/** Adăugare pe loc: nume, fel, Enter. Producătorul și restul se completează apoi din „Editează”. */
export default function QuickAddVariety({ crop, defaultKind, onCreated }: QuickAddVarietyProps) {
  const show = useNotificationStore((state) => state.show)
  const create = useCreateCropVariety()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CropVarietyKind>(defaultKind)
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || create.isPending) return
    setError('')
    create.mutate(
      { crop_id: crop.id, name: trimmed, kind, producer: '', maturity_group: '', notes: '' },
      {
        onSuccess: (variety) => {
          show(`${trimmed} a fost adăugat la ${crop.name}.`, 'success')
          setName('')
          onCreated(variety)
        },
        onError: (mutationError: unknown) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut adăuga.')),
      }
    )
  }

  return (
    <Box
      component="form"
      onSubmit={submit}
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 1,
        p: 1.5,
        borderRadius: 1.5,
        border: '1px dashed #9fb0a6',
      }}
    >
      <TextField
        size="small"
        label="Adaugă un hibrid sau un soi"
        placeholder="Numele de pe sac"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setError('')
        }}
        error={Boolean(error)}
        helperText={error || undefined}
        sx={{ flex: '1 1 220px' }}
      />
      <ToggleButtonGroup
        exclusive
        size="small"
        value={kind}
        onChange={(_, value: CropVarietyKind | null) => value && setKind(value)}
        aria-label="Fel"
        sx={{ height: 40 }}
      >
        {(Object.keys(VARIETY_KIND_LABEL) as CropVarietyKind[]).map((value) => (
          <ToggleButton key={value} value={value} sx={{ px: 2, textTransform: 'none' }}>
            {VARIETY_KIND_LABEL[value]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Button
        type="submit"
        variant="contained"
        startIcon={<AddOutlined />}
        disabled={!name.trim() || create.isPending}
        sx={{ height: 40 }}
      >
        Adaugă
      </Button>
    </Box>
  )
}
