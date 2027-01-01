import { useState } from 'react'
import { AgricultureOutlined } from '@mui/icons-material'
import { Alert, Button, Paper, Stack, Typography } from '@mui/material'
import type { WorkHarvest } from '../../../api/crops.api'
import { useRecordWorkHarvest, useWorkHarvest } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { formatQuantity, toNumber } from '../completion.helpers'
import HarvestFields from './HarvestFields'

/** Producția unei lucrări de recoltat finalizate: se vede, se completează sau se corectează (T152). */
export default function WorkHarvestCard({ operationId }: { operationId: number }) {
  const { data: harvest } = useWorkHarvest(operationId)
  const [editing, setEditing] = useState(false)
  if (!harvest) return null
  const missing = harvest.quantity == null
  // la lucrările vechi, producția e trecută direct pe cultură
  const enteredOnCrop = missing && (harvest.production_total ?? 0) > 0

  return (
    <Paper
      aria-label="Producția"
      sx={{
        p: 2.5,
        mb: 2.5,
        borderRadius: '24px',
        boxShadow: 'none',
        border: '1px solid rgba(24,63,45,0.08)',
      }}
    >
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1 }}>
        <AgricultureOutlined color="primary" />
        <Typography sx={{ fontWeight: 900, fontSize: '1.1rem' }}>Producția</Typography>
      </Stack>
      {editing ? (
        <WorkHarvestForm harvest={harvest} onClose={() => setEditing(false)} />
      ) : (
        <>
          <Typography>
            {missing
              ? enteredOnCrop
                ? 'Producția e trecută pe cultură, nu pe această lucrare.'
                : 'Producția nu e trecută încă.'
              : `${formatQuantity(harvest.quantity!)} ${harvest.unit} la această lucrare`}
          </Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
            {harvest.crop_name}: {formatQuantity(harvest.production_total ?? 0)} {harvest.unit} în
            total, {formatQuantity(harvest.recorded_quantity)} {harvest.unit} puse în stoc
          </Typography>
          {harvest.crop_status !== 'compromised' && (
            <Button
              variant={missing && !enteredOnCrop ? 'contained' : 'text'}
              size="small"
              onClick={() => setEditing(true)}
              sx={{ mt: 1 }}
            >
              {missing ? 'Adaugă producția lucrării' : 'Corectează'}
            </Button>
          )}
        </>
      )}
    </Paper>
  )
}

function WorkHarvestForm({ harvest, onClose }: { harvest: WorkHarvest; onClose: () => void }) {
  const show = useNotificationStore((state) => state.show)
  const record = useRecordWorkHarvest()
  const [quantity, setQuantity] = useState(harvest.quantity != null ? String(harvest.quantity) : '')
  const [toStock, setToStock] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const value = toNumber(quantity)
    if (value == null || value < 0) {
      setError('Producția trebuie să fie un număr pozitiv.')
      return
    }
    setError(null)
    record.mutate(
      { operationId: harvest.operation_id, quantity: value, toStock },
      {
        onSuccess: () => {
          show('Producția a fost salvată.', 'success')
          onClose()
        },
        onError: (mutationError) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut salva producția.')),
      }
    )
  }

  return (
    <Stack spacing={1.5} sx={{ mt: 1 }}>
      {harvest.quantity == null && (harvest.production_total ?? 0) > 0 && (
        <Alert severity="info">
          Cultura are deja {formatQuantity(harvest.production_total!)} {harvest.unit}. Ce scrii aici
          se adaugă la ele.
        </Alert>
      )}
      <HarvestFields
        harvest={harvest}
        quantity={quantity}
        toStock={toStock}
        onQuantityChange={setQuantity}
        onToStockChange={setToStock}
      />
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button onClick={onClose} disabled={record.isPending}>
          Renunță
        </Button>
        <Button variant="contained" onClick={submit} disabled={record.isPending}>
          {record.isPending ? 'Se salvează...' : 'Salvează'}
        </Button>
      </Stack>
    </Stack>
  )
}
