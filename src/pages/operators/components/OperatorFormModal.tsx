import { AutorenewOutlined } from '@mui/icons-material'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
} from '@mui/material'
import { generateTemporaryPassword } from '../../../utils/password'
import type { OperatorFormErrors, OperatorFormValues } from '../../../schemas/operator.schema'
import { useFarmSettings } from '../../../hooks/useFarmSettings'

type FormMode = 'create' | 'edit' | 'view'

type OperatorFormModalProps = {
  open: boolean
  mode: FormMode
  formState: OperatorFormValues
  errors: OperatorFormErrors
  submitting: boolean
  onClose: () => void
  onSubmit: () => void
  onChange: (updater: (prev: OperatorFormValues) => OperatorFormValues) => void
}

export default function OperatorFormModal({
  open,
  mode,
  formState,
  errors,
  submitting,
  onClose,
  onSubmit,
  onChange,
}: OperatorFormModalProps) {
  const isView = mode === 'view'
  const { data: settings } = useFarmSettings()
  const farmHours = settings?.work_hours_per_day ?? 8

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {mode === 'create'
          ? 'Operator nou'
          : mode === 'edit'
            ? 'Editează operator'
            : 'Detalii operator'}
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              label="Prenume"
              required
              value={formState.first_name}
              onChange={(event) =>
                onChange((prev) => ({ ...prev, first_name: event.target.value }))
              }
              disabled={submitting || isView}
              error={Boolean(errors.first_name)}
              helperText={errors.first_name}
              fullWidth
            />
            <TextField
              label="Nume"
              value={formState.last_name}
              onChange={(event) => onChange((prev) => ({ ...prev, last_name: event.target.value }))}
              disabled={submitting || isView}
              error={Boolean(errors.last_name)}
              helperText={errors.last_name}
              fullWidth
            />
          </Stack>

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              label="Telefon"
              value={formState.phone}
              onChange={(event) => onChange((prev) => ({ ...prev, phone: event.target.value }))}
              disabled={submitting || isView}
              error={Boolean(errors.phone)}
              helperText={errors.phone}
              fullWidth
            />
            <TextField
              label="Email"
              type="email"
              value={formState.email}
              onChange={(event) => onChange((prev) => ({ ...prev, email: event.target.value }))}
              disabled={submitting || isView}
              error={Boolean(errors.email)}
              helperText={
                errors.email ?? (isView ? undefined : 'Opțional: fără e-mail intră cu telefonul.')
              }
              fullWidth
            />
          </Stack>

          {mode === 'create' && (
            <TextField
              label="Parolă provizorie"
              value={formState.password}
              onChange={(event) => onChange((prev) => ({ ...prev, password: event.target.value }))}
              disabled={submitting}
              error={Boolean(errors.password)}
              helperText={
                errors.password ??
                'Opțional: cu ea operatorul intră imediat (cu telefonul) și și-o schimbă la prima intrare. Gol = fără acces încă.'
              }
              autoComplete="off"
              fullWidth
              slotProps={{
                htmlInput: { spellCheck: false, style: { fontFamily: 'monospace' } },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title="Generează o parolă">
                        <IconButton
                          aria-label="Generează o parolă"
                          onClick={() =>
                            onChange((prev) => ({ ...prev, password: generateTemporaryPassword() }))
                          }
                          disabled={submitting}
                          edge="end"
                        >
                          <AutorenewOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}

          <TextField
            label="Program (ore pe zi)"
            value={formState.work_hours_per_day}
            onChange={(event) =>
              onChange((prev) => ({ ...prev, work_hours_per_day: event.target.value }))
            }
            disabled={submitting || isView}
            error={Boolean(errors.work_hours_per_day)}
            helperText={
              errors.work_hours_per_day ??
              `Gol = programul fermei (${farmHours} h pe zi). Lucrările mai lungi se împart pe zile.`
            }
            placeholder={String(farmHours)}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            fullWidth
          />

          <TextField
            label="Tarif pe oră (lei)"
            value={formState.hourly_rate}
            onChange={(event) => onChange((prev) => ({ ...prev, hourly_rate: event.target.value }))}
            disabled={submitting || isView}
            error={Boolean(errors.hourly_rate)}
            helperText={
              errors.hourly_rate ??
              (isView ? undefined : 'Pentru manopera din costul lucrărilor. Gol = nu se socotește.')
            }
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            fullWidth
          />

          <TextField
            label="Notițe"
            value={formState.notes}
            onChange={(event) => onChange((prev) => ({ ...prev, notes: event.target.value }))}
            disabled={submitting || isView}
            error={Boolean(errors.notes)}
            helperText={errors.notes}
            fullWidth
            multiline
            minRows={3}
          />
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit" disabled={submitting}>
          {isView ? 'Închide' : 'Anulează'}
        </Button>
        {!isView && (
          <Button onClick={onSubmit} variant="contained" disabled={submitting}>
            {mode === 'create' ? 'Creează' : 'Salvează'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
