import { useMemo, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/ro'
import type { Field } from '../../../api/fields.api'
import { useFieldCrops } from '../../../hooks/useCrops'
import { useFarmSettings } from '../../../hooks/useFarmSettings'
import { useCreateFieldOperationBatch } from '../../../hooks/useFieldOperations'
import { useFields } from '../../../hooks/useFields'
import { useOperationPackages } from '../../../hooks/useOperationPackages'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import {
  dayLabel,
  stepsForFieldVariety,
  stepsForOtherCrop,
  stepStarts,
} from '../../operation-packages/packageHelpers'
import { useOperationTemplates } from '../../../hooks/useOperations'
import MissingCropAlert from './MissingCropAlert'

type Props = {
  onClose: () => void
  /** Pachetul ales din start (butonul „Planifică” de pe pagina pachetelor). */
  defaultPackageId?: number
}

const operationsLabel = (count: number) => (count === 1 ? '1 lucrare' : `${count} lucrări`)

const formatHa = (value: number | null) =>
  value == null ? '' : ` · ${value.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} ha`

/** Mâine, la ora de începere a zilei de lucru din setările fermei (implicit 08:00). */
function defaultStart(workDayStart: string | undefined) {
  const [hours, minutes] = (workDayStart ?? '08:00').split(':').map(Number)
  return dayjs()
    .add(1, 'day')
    .hour(hours || 0)
    .minute(minutes || 0)
    .second(0)
    .millisecond(0)
}

/**
 * Planificarea dintr-un pachet de lucrări (T58): pachetul, terenul și începutul; fiecare lucrare
 * primește data ei după ziua din pachet, iar datele se pot muta înainte de salvare. Lucrările se
 * creează planificate, fără echipaj: echipajele se pun apoi din Alocări sau din lucrare.
 */
export default function FromPackageDialog({ onClose, defaultPackageId }: Props) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const show = useNotificationStore((s) => s.show)
  const { data: packages, isPending: packagesPending } = useOperationPackages()
  const { data: fields } = useFields()
  const { data: openCrops } = useFieldCrops({ status: 'open' })
  const { data: templates } = useOperationTemplates()
  const { data: settings } = useFarmSettings()
  const createBatch = useCreateFieldOperationBatch()

  const [packageId, setPackageId] = useState<number | null>(defaultPackageId ?? null)
  const [field, setField] = useState<Field | null>(null)
  const [start, setStart] = useState<Dayjs | null>(null)
  // datele mutate de mână, pe poziția lucrării; se pierd când se schimbă pachetul sau începutul
  const [moved, setMoved] = useState<Record<number, Dayjs | null>>({})

  const pkg = packages?.find((item) => item.id === packageId) ?? null
  const workDayStart = settings?.work_day_start
  const startAt = useMemo(() => start ?? defaultStart(workDayStart), [start, workDayStart])
  const dates = useMemo(
    () => (pkg ? stepStarts(startAt, pkg).map((date, index) => moved[index] ?? date) : []),
    [pkg, startAt, moved]
  )
  const sortedFields = useMemo(
    () => [...(fields ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'ro')),
    [fields]
  )

  // lucrările se leagă de cultura deschisă a terenului; fără ea, sau cu un pachet pentru altă
  // cultură, nu se pot planifica (T107, T150)
  const fieldCrop = field ? openCrops?.find((crop) => crop.field_id === field.id) : undefined
  const otherCropSteps = pkg && fieldCrop ? stepsForOtherCrop(pkg, fieldCrop.crop_id) : []
  const otherCropNames = [...new Set(otherCropSteps.map((step) => step.crop_name))].join(', ')
  const steps = stepsForFieldVariety(pkg?.steps ?? [], fieldCrop, templates ?? [])
  const missingSteps = steps.filter((item) => item.missing)
  const noCrop = Boolean(field && openCrops && !fieldCrop)

  const deletedTemplate = pkg?.steps.some((step) => step.template_deleted)
  const invalidDate = dates.some((date) => !date || !date.isValid())
  const canSubmit = Boolean(
    pkg &&
    fieldCrop &&
    templates &&
    !deletedTemplate &&
    !invalidDate &&
    otherCropSteps.length === 0 &&
    missingSteps.length === 0
  )

  const submit = async () => {
    if (!pkg || !field) return
    try {
      const result = await createBatch.mutateAsync({
        package_id: pkg.id,
        operations: steps.map(({ step }, index) => ({
          field_id: field.id,
          operation_template_id: step.template_id,
          planned_start_at: dates[index]!.toISOString(),
          area_planned_ha: field.area_ha,
          status: 'planned',
        })),
      })
      show(`Am planificat ${operationsLabel(result.created)} pe ${field.name}.`, 'success')
      onClose()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut planifica lucrările.'), 'error')
    }
  }

  const busy = createBatch.isPending

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
    >
      <DialogTitle>Planifică dintr-un pachet</DialogTitle>
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ro">
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {!packagesPending && packages?.length === 0 ? (
              <Alert severity="info">
                Nu există încă pachete de lucrări. Le creezi din Configurare → Nomenclatoare →
                Pachete de lucrări.
              </Alert>
            ) : (
              <TextField
                select
                label="Pachet"
                value={packageId != null ? String(packageId) : ''}
                onChange={(event) => {
                  setPackageId(Number(event.target.value))
                  setMoved({})
                }}
              >
                {(packages ?? []).map((item) => (
                  <MenuItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Autocomplete
              options={sortedFields}
              value={field}
              onChange={(_, value) => setField(value)}
              getOptionLabel={(option) => option.name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderOption={({ key, ...props }, option) => (
                <li key={key} {...props}>
                  {option.name}
                  <Box component="span" sx={{ color: 'text.secondary', ml: 0.5 }}>
                    {formatHa(option.area_ha)}
                  </Box>
                </li>
              )}
              renderInput={(params) => <TextField {...params} label="Teren" />}
            />
            {fieldCrop && otherCropSteps.length > 0 && (
              <Alert severity="error">
                Pe {field?.name} e cultura {fieldCrop.crop_name}, dar pachetul are lucrări pentru{' '}
                {otherCropNames}: {otherCropSteps.map((step) => step.template_name).join(', ')}.
                Alege un pachet potrivit culturii.
              </Alert>
            )}
            {fieldCrop && missingSteps.length > 0 && (
              <Alert severity="error">
                Pe {field?.name} e hibridul {fieldCrop.variety_name}, care nu are template pentru:{' '}
                {missingSteps.map((item) => item.step.operation_label).join(', ')}. Adaugă-l din
                Configurare → Nomenclatoare → Template-uri.
              </Alert>
            )}
            {field && noCrop && <MissingCropAlert fieldId={field.id} />}
            <DateTimePicker
              label="Începe"
              value={startAt}
              onChange={(value: Dayjs | null) => {
                setStart(value)
                setMoved({})
              }}
              ampm={false}
              format="DD.MM.YYYY HH:mm"
              slotProps={{ textField: { fullWidth: true } }}
            />

            {pkg && (
              <Box>
                <Typography sx={{ fontWeight: 600, fontSize: '0.9rem', mb: 0.5 }}>
                  Lucrările ({pkg.steps.length})
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mb: 1.5 }}>
                  Datele vin din zilele pachetului; poți muta oricare lucrare. Echipajele le aloci
                  după aceea.
                </Typography>
                <Stack spacing={1.5}>
                  {steps.map(({ step, replaced }, index) => (
                    <Stack
                      key={step.id ?? index}
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={1}
                      sx={{ alignItems: { sm: 'center' } }}
                    >
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.9rem', fontWeight: 600 }}>
                          {index + 1}. {step.template_name}
                        </Typography>
                        <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
                          {step.operation_label} · {dayLabel(step.offset_days)}
                        </Typography>
                        {replaced && (
                          <Typography sx={{ fontSize: '0.78rem', color: 'success.dark' }}>
                            Potrivit hibridului de pe teren: {fieldCrop?.variety_name}
                          </Typography>
                        )}
                        {step.template_deleted && (
                          <Typography sx={{ fontSize: '0.78rem', color: 'error.main' }}>
                            Template-ul a fost șters; schimbă lucrarea în pachet.
                          </Typography>
                        )}
                      </Box>
                      <DateTimePicker
                        label="Start planificat"
                        value={dates[index] ?? null}
                        onChange={(value: Dayjs | null) =>
                          setMoved((current) => ({ ...current, [index]: value }))
                        }
                        ampm={false}
                        format="DD.MM.YYYY HH:mm"
                        slotProps={{
                          textField: { size: 'small', sx: { width: { xs: '100%', sm: 210 } } },
                        }}
                      />
                    </Stack>
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        </DialogContent>
      </LocalizationProvider>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          Anulează
        </Button>
        <Button variant="contained" onClick={submit} loading={busy} disabled={!canSubmit}>
          {pkg ? `Planifică ${operationsLabel(pkg.steps.length)}` : 'Planifică'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
