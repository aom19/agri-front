import { useMemo, useState } from 'react'
import {
  AddOutlined,
  ArrowDownwardOutlined,
  ArrowUpwardOutlined,
  DeleteOutlined,
} from '@mui/icons-material'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormHelperText,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { OperationPackage } from '../../api/operationPackage.api'
import { useOperationTemplates } from '../../hooks/useOperations'
import { useSaveOperationPackage } from '../../hooks/useOperationPackages'
import { operationTypeLabel } from '../../schemas/operation.schema'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import {
  MAX_PACKAGE_DAY,
  MAX_PACKAGE_STEPS,
  hasPackageErrors,
  newStepKey,
  packageFormToPayload,
  packageToForm,
  validatePackageForm,
  type PackageForm,
  type PackageStepForm,
} from './packageHelpers'

type Props = {
  /** null: pachet nou. */
  pkg: OperationPackage | null
  onClose: () => void
}

/** Crearea sau editarea unui pachet: numele și lucrările, în ordine, cu ziua fiecăreia. */
export default function PackageFormDialog({ pkg, onClose }: Props) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const show = useNotificationStore((s) => s.show)
  const { data: templates } = useOperationTemplates()
  const save = useSaveOperationPackage()
  const [form, setForm] = useState<PackageForm>(() => packageToForm(pkg))
  const [submitted, setSubmitted] = useState(false)

  const sortedTemplates = useMemo(
    () => [...(templates ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'ro')),
    [templates]
  )
  const errors = validatePackageForm(form)
  const shown = submitted ? errors : { stepErrors: [] as string[] }

  const setStep = (key: number, patch: Partial<PackageStepForm>) =>
    setForm((current) => ({
      ...current,
      steps: current.steps.map((step) => (step.key === key ? { ...step, ...patch } : step)),
    }))

  const moveStep = (index: number, delta: number) =>
    setForm((current) => {
      const steps = [...current.steps]
      ;[steps[index], steps[index + delta]] = [steps[index + delta], steps[index]]
      return { ...current, steps }
    })

  const addStep = () =>
    setForm((current) => ({
      ...current,
      // lucrarea nouă începe în ziua ultimei, cel mai des urmează imediat
      steps: [
        ...current.steps,
        { key: newStepKey(), templateId: '', day: current.steps.at(-1)?.day || '1' },
      ],
    }))

  const submit = async () => {
    setSubmitted(true)
    if (hasPackageErrors(errors)) return
    try {
      await save.mutateAsync({ id: pkg?.id ?? null, payload: packageFormToPayload(form) })
      show(pkg ? 'Pachetul a fost salvat.' : 'Pachetul a fost creat.', 'success')
      onClose()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut salva pachetul.'), 'error')
    }
  }

  const busy = save.isPending

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
    >
      <DialogTitle>{pkg ? 'Editează pachetul' : 'Pachet nou'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Nume"
            placeholder="ex. Lucernă, o coasă"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            error={Boolean(shown.name)}
            helperText={shown.name}
            slotProps={{ htmlInput: { maxLength: 120 } }}
            required
          />
          <TextField
            label="Descriere"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            multiline
            minRows={2}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />

          <div>
            <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>Lucrările</Typography>
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mb: 1.5 }}>
              În ordinea în care se fac. Ziua spune când începe lucrarea față de prima (ziua 1);
              două lucrări pot începe în aceeași zi.
            </Typography>
            <Stack spacing={1.5}>
              {form.steps.map((step, index) => (
                <Stack key={step.key} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                  <Typography sx={{ pt: 1, width: 22, flexShrink: 0, color: 'text.secondary' }}>
                    {index + 1}.
                  </Typography>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    sx={{ flex: 1, minWidth: 0 }}
                  >
                    <TextField
                      select
                      size="small"
                      label="Template"
                      value={step.templateId}
                      onChange={(event) => setStep(step.key, { templateId: event.target.value })}
                      error={Boolean(shown.stepErrors[index]) && !step.templateId}
                      sx={{ flex: 1, minWidth: 0 }}
                    >
                      {sortedTemplates.map((template) => (
                        <MenuItem key={template.id} value={String(template.id)}>
                          {template.name}
                          <Typography
                            component="span"
                            sx={{ color: 'text.secondary', fontSize: '0.8rem', ml: 1 }}
                          >
                            {operationTypeLabel(template.operation_type)}
                          </Typography>
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      size="small"
                      label="Ziua"
                      type="number"
                      value={step.day}
                      onChange={(event) => setStep(step.key, { day: event.target.value })}
                      error={Boolean(shown.stepErrors[index]) && Boolean(step.templateId)}
                      slotProps={{ htmlInput: { min: 1, max: MAX_PACKAGE_DAY } }}
                      sx={{ width: { xs: '100%', sm: 96 } }}
                    />
                  </Stack>
                  <Stack direction={{ xs: 'column', sm: 'row' }}>
                    <Tooltip title="Mută mai sus">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Mută lucrarea ${index + 1} mai sus`}
                          disabled={index === 0}
                          onClick={() => moveStep(index, -1)}
                        >
                          <ArrowUpwardOutlined fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Mută mai jos">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Mută lucrarea ${index + 1} mai jos`}
                          disabled={index === form.steps.length - 1}
                          onClick={() => moveStep(index, 1)}
                        >
                          <ArrowDownwardOutlined fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Scoate lucrarea">
                      <IconButton
                        size="small"
                        aria-label={`Scoate lucrarea ${index + 1}`}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            steps: current.steps.filter((item) => item.key !== step.key),
                          }))
                        }
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Stack>
              ))}
            </Stack>
            {shown.stepErrors.map(
              (message, index) =>
                message && (
                  <FormHelperText key={index} error>
                    Lucrarea {index + 1}: {message}
                  </FormHelperText>
                )
            )}
            {shown.steps && <FormHelperText error>{shown.steps}</FormHelperText>}
            <Button
              startIcon={<AddOutlined />}
              onClick={addStep}
              disabled={form.steps.length >= MAX_PACKAGE_STEPS}
              sx={{ mt: 1 }}
            >
              Adaugă lucrare
            </Button>
          </div>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          Anulează
        </Button>
        <Button variant="contained" onClick={submit} loading={busy}>
          Salvează
        </Button>
      </DialogActions>
    </Dialog>
  )
}
