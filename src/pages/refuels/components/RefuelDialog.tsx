import { useMemo, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { Machine } from '../../../api/machine.api'
import type { Resource } from '../../../api/resource.api'
import { useMachines } from '../../../hooks/useMachines'
import { useResources } from '../../../hooks/useResources'
import { useCreateRefuel } from '../../../hooks/useRefuels'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { meterWarning } from '../meterWarning'
import { formatLei, formatMoney, formatStockQuantity } from '../../../utils/stockMovements'

/** Momentul de acum pentru `datetime-local` (YYYY-MM-DDTHH:mm, ora locală). */
function nowLocal(now = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`
}

/** Combustibilul potrivit utilajului: motorina pentru diesel, benzina pentru benzină. */
function defaultFuelFor(machine: Machine | null, fuels: Resource[]): Resource | undefined {
  if (fuels.length === 0) return undefined
  const pattern =
    machine?.fuel_type === 'gasoline' || machine?.fuel_type === 'hybrid'
      ? /benzin|gasoline|petrol/i
      : /motorin|diesel/i
  return (
    fuels.find((fuel) => pattern.test(fuel.name)) ??
    [...fuels].sort((a, b) => b.quantity - a.quantity)[0]
  )
}

function parseNumber(value: string) {
  const parsed = Number(value.replace(',', '.'))
  return value.trim() === '' || !Number.isFinite(parsed) ? null : parsed
}

type Props = {
  open: boolean
  onClose: () => void
  initialMachineId?: number
}

export default function RefuelDialog({ open, onClose, initialMachineId }: Props) {
  const { data: allMachines = [], isPending: machinesPending } = useMachines()
  const { data: fuels = [] } = useResources({ category: 'fuel' })
  const create = useCreateRefuel()

  const machines = useMemo(
    () =>
      allMachines
        .filter((machine) => machine.fuel_type !== 'electric')
        .sort((a, b) => a.name.localeCompare(b.name, 'ro')),
    [allMachines]
  )

  const [machineId, setMachineId] = useState<number | null>(initialMachineId ?? null)
  const [chosenResourceId, setChosenResourceId] = useState<number | null>(null)
  const [liters, setLiters] = useState('')
  const [refueledAt, setRefueledAt] = useState(nowLocal)
  const [hourMeter, setHourMeter] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [savedNote, setSavedNote] = useState<string | null>(null)

  const machine = machines.find((item) => item.id === machineId) ?? null
  // combustibilul ales de mână rămâne; altfel, cel potrivit utilajului
  const resource =
    fuels.find((fuel) => fuel.id === chosenResourceId) ?? defaultFuelFor(machine, fuels)
  const litersValue = parseNumber(liters)
  const hoursWarning = meterWarning(parseNumber(hourMeter), machine?.operating_hours)
  const notEnough = resource != null && litersValue != null && litersValue > resource.quantity

  const reset = (keepContext: boolean) => {
    setMachineId(keepContext ? null : (initialMachineId ?? null))
    setLiters('')
    setHourMeter('')
    setNotes('')
    setError(null)
    if (!keepContext) {
      setChosenResourceId(null)
      setRefueledAt(nowLocal())
      setSavedNote(null)
    }
  }

  const close = () => {
    reset(false)
    onClose()
  }

  const save = (addAnother: boolean) => {
    if (!machine) return setError('Alege utilajul.')
    if (!resource) return setError('Nu există nicio resursă de combustibil în Stocuri.')
    if (litersValue == null || litersValue <= 0) return setError('Scrie câți litri.')
    const hours = parseNumber(hourMeter)
    if (hourMeter.trim() !== '' && hours == null)
      return setError('Orele de pe bord nu sunt un număr.')

    setError(null)
    create.mutate(
      {
        machine_id: machine.id,
        resource_id: resource.id,
        liters: litersValue,
        refueled_at: new Date(refueledAt).toISOString(),
        hour_meter: hours,
        notes: notes.trim(),
      },
      {
        onSuccess: (refuel) => {
          if (!addAnother) {
            close()
            return
          }
          setSavedNote(
            `Salvat: ${refuel.machine_name}, ${formatStockQuantity(refuel.liters)} L. Poți trece următorul utilaj.`
          )
          reset(true)
        },
        onError: (err) => setError(getApiErrorMessage(err, 'Alimentarea nu a putut fi salvată')),
      }
    )
  }

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>Alimentare nouă</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          {savedNote && <Alert severity="success">{savedNote}</Alert>}

          <Autocomplete<Machine>
            options={machines}
            loading={machinesPending}
            noOptionsText="Niciun utilaj găsit"
            loadingText="Se încarcă…"
            value={machine}
            onChange={(_, value) => setMachineId(value?.id ?? null)}
            getOptionLabel={(option) => option.name}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, option) => {
              const { key, ...rest } = props
              return (
                <li key={key} {...rest}>
                  <Stack>
                    <Typography variant="body2">{option.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {[
                        option.code,
                        option.registration_number,
                        option.status !== 'active' ? 'nu e activ' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Stack>
                </li>
              )
            }}
            renderInput={(params) => <TextField {...params} label="Utilaj" required autoFocus />}
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Litri"
              value={liters}
              onChange={(event) => setLiters(event.target.value)}
              slotProps={{
                htmlInput: { inputMode: 'decimal' },
                input: { endAdornment: <InputAdornment position="end">L</InputAdornment> },
              }}
              error={notEnough}
              required
              sx={{ flex: 1 }}
            />
            <TextField
              label="Data și ora"
              type="datetime-local"
              value={refueledAt}
              onChange={(event) => setRefueledAt(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ flex: 1 }}
            />
          </Stack>

          <TextField
            select
            label="Combustibil"
            value={resource?.id ?? ''}
            onChange={(event) => setChosenResourceId(Number(event.target.value))}
            helperText={
              resource
                ? `În stoc: ${formatStockQuantity(resource.quantity)} ${resource.unit} · preț mediu ${formatMoney(resource.price_per_unit)} lei`
                : 'Adaugă întâi o resursă de combustibil în Stocuri.'
            }
            error={notEnough}
          >
            {fuels.map((fuel) => (
              <MenuItem key={fuel.id} value={fuel.id}>
                {fuel.name}
              </MenuItem>
            ))}
          </TextField>

          {resource && litersValue != null && litersValue > 0 && (
            <Typography variant="body2" color={notEnough ? 'error' : 'text.secondary'}>
              {notEnough
                ? `În stoc sunt doar ${formatStockQuantity(resource.quantity)} ${resource.unit}.`
                : `Iese din stoc la prețul mediu: ${formatLei(litersValue * resource.price_per_unit)}.`}
            </Typography>
          )}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Ore pe bord (opțional)"
              value={hourMeter}
              onChange={(event) => setHourMeter(event.target.value)}
              slotProps={{
                htmlInput: { inputMode: 'decimal' },
                formHelperText: {
                  sx: hoursWarning ? { color: 'warning.main', fontWeight: 700 } : undefined,
                },
              }}
              helperText={
                hoursWarning ??
                (machine?.operating_hours != null
                  ? `Contor estimat: ${Math.round(machine.operating_hours)} h`
                  : 'Dau orele exacte ale utilajului')
              }
              sx={{ flex: 1 }}
            />
            <TextField
              label="Observații"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              sx={{ flex: 2 }}
            />
          </Stack>

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={close} disabled={create.isPending}>
          Închide
        </Button>
        <Button
          variant="outlined"
          onClick={() => save(true)}
          disabled={create.isPending || notEnough}
        >
          Salvează și adaugă alta
        </Button>
        <Button
          variant="contained"
          onClick={() => save(false)}
          disabled={create.isPending || notEnough}
          startIcon={create.isPending ? <CircularProgress size={16} /> : undefined}
        >
          Salvează
        </Button>
      </DialogActions>
    </Dialog>
  )
}
