import { useState } from 'react'
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { Refuel } from '../../../api/refuels.api'
import { useMachines } from '../../../hooks/useMachines'
import { useCorrectRefuel } from '../../../hooks/useRefuels'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { formatStockQuantity } from '../../../utils/stockMovements'
import { toDateTimeLocal, toIsoOrNull } from '../../field-operations/formState'
import { toNumber } from '../../field-operations/completion.helpers'
import { meterWarning } from '../meterWarning'

/**
 * Corectarea unei alimentări (T72): momentul și orele de pe bord. Litrii lucrărilor se recalculează
 * singuri; pentru alți litri sau alt utilaj, alimentarea se anulează și se trece din nou.
 */
export default function CorrectRefuelDialog({
  refuel,
  onClose,
}: {
  refuel: Refuel
  onClose: () => void
}) {
  const show = useNotificationStore((s) => s.show)
  const correct = useCorrectRefuel()
  const [at, setAt] = useState(toDateTimeLocal(refuel.refueled_at))
  const [meter, setMeter] = useState(refuel.hour_meter != null ? String(refuel.hour_meter) : '')
  const { data: machines = [] } = useMachines()
  const machine = machines.find((item) => item.id === refuel.machine_id)
  const hoursWarning = meterWarning(toNumber(meter), machine?.operating_hours)

  const submit = () => {
    const refueledAt = toIsoOrNull(at)
    if (!refueledAt) {
      show('Completează momentul alimentării.', 'warning')
      return
    }
    const hourMeter = toNumber(meter)
    if (meter.trim() !== '' && (hourMeter == null || hourMeter < 0)) {
      show('Orele de pe bord trebuie să fie un număr pozitiv.', 'warning')
      return
    }
    correct.mutate(
      { id: refuel.id, payload: { refueled_at: refueledAt, hour_meter: hourMeter } },
      {
        onSuccess: () => {
          show('Alimentarea a fost corectată.', 'success')
          onClose()
        },
        onError: (error) =>
          show(getApiErrorMessage(error, 'Nu am putut corecta alimentarea.'), 'error'),
      }
    )
  }

  return (
    <Dialog open onClose={correct.isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 900 }}>Corectează alimentarea</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
            {refuel.machine_name} · {formatStockQuantity(refuel.liters)} {refuel.unit}. Litrii
            lucrărilor se recalculează după momentul nou. Pentru alți litri sau alt utilaj, anulează
            alimentarea și trece-o din nou.
          </Typography>
          <TextField
            label="Momentul alimentării"
            type="datetime-local"
            value={at}
            onChange={(e) => setAt(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Ore pe bord (opțional)"
            value={meter}
            onChange={(e) => setMeter(e.target.value)}
            helperText={hoursWarning}
            slotProps={{
              htmlInput: { inputMode: 'decimal' },
              formHelperText: {
                sx: hoursWarning ? { color: 'warning.main', fontWeight: 700 } : undefined,
              },
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={correct.isPending}>
          Renunță
        </Button>
        <Button variant="contained" onClick={submit} disabled={correct.isPending}>
          {correct.isPending ? <CircularProgress size={20} /> : 'Salvează'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
