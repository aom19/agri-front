import { useState } from 'react'
import { isAxiosError } from 'axios'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormHelperText,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
} from '@mui/material'
import type { Resource } from '../../../api/resource.api'
import { useCropVarieties } from '../../../hooks/useCrops'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useCreateResource, useUpdateResource } from '../../../hooks/useResources'
import {
  defaultUnitByCategory,
  resourceCategoryOptions,
  resourceFormSchema,
  resourceUnitLabel,
  resourceUnitOptions,
  resourceUnitValues,
  resourceWithMovementsSchema,
  type ResourceCategoryValue,
  type ResourceFormErrors,
  type ResourceFormState,
  type ResourceUnitValue,
} from '../../../schemas/resource.schema'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { formatLei, formatStockQuantity } from '../../../utils/stockMovements'

type ResourceFormDialogProps = {
  open: boolean
  /** Resursa editată; fără ea, se creează una nouă. */
  resource: Resource | null
  onClose: () => void
  /** După creare: stocul vine din prima achiziție. */
  onCreated?: (resource: Resource) => void
}

const initialFormState: ResourceFormState = {
  name: '',
  category: '',
  unit: '',
  minimumQuantity: '0',
  notes: '',
}

// O resursă de recoltă poate avea unitatea culturii, din afara listei: atunci unitatea se alege.
const isListedUnit = (unit: string): unit is ResourceUnitValue =>
  (resourceUnitValues as readonly string[]).includes(unit)

function mapResourceToFormState(resource: Resource): ResourceFormState {
  return {
    name: resource.name,
    category: resource.category,
    unit: resource.has_movements || isListedUnit(resource.unit) ? resource.unit : '',
    minimumQuantity: String(resource.minimum_quantity),
    notes: resource.notes ?? '',
  }
}

/**
 * Crearea sau editarea unei resurse: nume, categorie, unitate, prag minim și notițe. Cantitatea
 * și prețul mediu nu se editează aici: vin din achiziții, consumuri și inventar.
 */
export default function ResourceFormDialog(props: ResourceFormDialogProps) {
  // formularul pornește de la zero la fiecare deschidere
  if (!props.open) return null
  return <ResourceFormDialogContent {...props} />
}

function ResourceFormDialogContent({ resource, onClose, onCreated }: ResourceFormDialogProps) {
  const show = useNotificationStore((state) => state.show)
  const createResource = useCreateResource()
  const updateResource = useUpdateResource()
  const [formState, setFormState] = useState<ResourceFormState>(
    resource ? mapResourceToFormState(resource) : initialFormState
  )
  const [formErrors, setFormErrors] = useState<ResourceFormErrors>({})
  // sămânța se poate lega de hibridul ei; un hibrid arhivat apare doar dacă e deja ales
  const [varietyId, setVarietyId] = useState(
    resource?.crop_variety_id ? String(resource.crop_variety_id) : ''
  )
  const { data: varieties } = useCropVarieties(
    { include_archived: true },
    useHasPermission('crops:read')
  )
  const varietyOptions = (varieties ?? []).filter(
    (variety) => !variety.archived || variety.id === resource?.crop_variety_id
  )
  const isSeed = formState.category === 'seed'
  const isPesticide = formState.category === 'pesticide'
  const [waitingDays, setWaitingDays] = useState(
    resource?.pre_harvest_days != null ? String(resource.pre_harvest_days) : ''
  )
  const [waitingError, setWaitingError] = useState<string>()
  const submitting = createResource.isPending || updateResource.isPending
  const isCreate = resource == null
  // stocul, prețul mediu și normele sunt deja în unitatea asta (T137)
  const locked = resource?.has_movements ?? false
  const formUnit = resourceUnitLabel(formState.unit)

  const close = () => {
    if (!submitting) onClose()
  }

  // La alegerea categoriei, unitatea ia valoarea obișnuită pentru ea, dacă n-a fost schimbată de mână.
  const changeCategory = (category: ResourceCategoryValue) =>
    setFormState((prev) => {
      const previousDefault = prev.category ? defaultUnitByCategory[prev.category] : ''
      const keepUnit = prev.unit !== '' && prev.unit !== previousDefault
      return { ...prev, category, unit: keepUnit ? prev.unit : defaultUnitByCategory[category] }
    })

  const handleSubmit = async () => {
    const schema = locked ? resourceWithMovementsSchema : resourceFormSchema
    const validation = schema.safeParse(formState)
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors
      const nextErrors: ResourceFormErrors = {}
      if (fieldErrors.name?.[0]) nextErrors.name = fieldErrors.name[0]
      if (fieldErrors.category?.[0]) nextErrors.category = fieldErrors.category[0]
      if (fieldErrors.unit?.[0]) nextErrors.unit = fieldErrors.unit[0]
      if (fieldErrors.minimumQuantity?.[0])
        nextErrors.minimumQuantity = fieldErrors.minimumQuantity[0]
      if (fieldErrors.notes?.[0]) nextErrors.notes = fieldErrors.notes[0]
      setFormErrors(nextErrors)
      show('Verifică datele introduse în formular.', 'warning')
      return
    }

    const waiting = isPesticide && waitingDays.trim() !== '' ? Number(waitingDays) : null
    if (waiting != null && (!Number.isInteger(waiting) || waiting < 0 || waiting > 365)) {
      setWaitingError('Scrie un număr întreg de zile, între 0 și 365.')
      show('Verifică datele introduse în formular.', 'warning')
      return
    }

    setWaitingError(undefined)
    setFormErrors({})
    const values = validation.data
    const payload = {
      name: values.name,
      category: values.category,
      unit: values.unit,
      minimum_quantity: Number(values.minimumQuantity),
      notes: values.notes || null,
      crop_variety_id: values.category === 'seed' && varietyId ? Number(varietyId) : null,
      pre_harvest_days: waiting,
    }

    try {
      if (isCreate) {
        const created = await createResource.mutateAsync(payload)
        show('Resursa a fost creată. Înregistrează prima achiziție.', 'success')
        onClose()
        onCreated?.(created)
      } else {
        // Cantitatea și prețul nu se editează: se schimbă prin mișcări de stoc.
        await updateResource.mutateAsync({ id: String(resource.id), payload })
        show('Resursa a fost actualizată.', 'success')
        onClose()
      }
    } catch (error) {
      // numele e al altei resurse (T143): mesajul stă și lângă câmp, nu doar în notificare
      if (isAxiosError(error) && error.response?.data?.field === 'name')
        setFormErrors({ name: getApiErrorMessage(error, 'Numele e deja folosit.') })
      show(getApiErrorMessage(error, 'Nu am putut salva resursa.'), 'error')
    }
  }

  const unitAdornment = formUnit
    ? { input: { endAdornment: <InputAdornment position="end">{formUnit}</InputAdornment> } }
    : undefined

  return (
    <Dialog open onClose={close} fullWidth maxWidth="md">
      <DialogTitle>{isCreate ? 'Creează resursă' : 'Editează resursă'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <TextField
            label="Nume"
            required
            value={formState.name}
            onChange={(event) => setFormState((prev) => ({ ...prev, name: event.target.value }))}
            disabled={submitting}
            error={Boolean(formErrors.name)}
            helperText={formErrors.name}
            fullWidth
          />

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <FormControl fullWidth error={Boolean(formErrors.category)} required>
              <InputLabel id="resource-category-label">Categorie</InputLabel>
              <Select
                labelId="resource-category-label"
                label="Categorie"
                value={formState.category}
                onChange={(event) => changeCategory(event.target.value as ResourceCategoryValue)}
                disabled={submitting || locked}
              >
                {resourceCategoryOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
              {formErrors.category && <FormHelperText>{formErrors.category}</FormHelperText>}
            </FormControl>

            <FormControl fullWidth error={Boolean(formErrors.unit)} required>
              <InputLabel id="resource-unit-label">Unitate</InputLabel>
              <Select
                labelId="resource-unit-label"
                label="Unitate"
                value={formState.unit}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    unit: event.target.value,
                  }))
                }
                disabled={submitting || locked}
              >
                {formState.unit && !isListedUnit(formState.unit) && (
                  <MenuItem value={formState.unit}>{formState.unit}</MenuItem>
                )}
                {resourceUnitOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
              <FormHelperText>
                {formErrors.unit ?? 'În ea se țin stocul, minimul și normele din template-uri.'}
              </FormHelperText>
            </FormControl>
          </Stack>

          {locked && (
            <Alert severity="info">
              Categoria și unitatea nu se mai pot schimba, pentru că resursa are mișcări de stoc.
              Pentru altă unitate, creează o resursă nouă.
            </Alert>
          )}

          {isSeed && varietyOptions.length > 0 && (
            <TextField
              select
              label="Hibrid / soi (opțional)"
              value={varietyId}
              onChange={(event) => setVarietyId(event.target.value)}
              disabled={submitting}
              helperText="Leagă sămânța de hibridul ei, ca stocul să apară în catalogul de culturi."
              fullWidth
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">Nelegată de un hibrid</MenuItem>
              {varietyOptions.map((variety) => (
                <MenuItem key={variety.id} value={String(variety.id)}>
                  {variety.crop_name} · {variety.name}
                  {variety.archived ? ' · arhivat' : ''}
                </MenuItem>
              ))}
            </TextField>
          )}

          {isPesticide && (
            <TextField
              label="Timp de pauză până la recoltat (zile)"
              value={waitingDays}
              onChange={(event) => setWaitingDays(event.target.value)}
              disabled={submitting}
              error={Boolean(waitingError)}
              helperText={
                waitingError ??
                'De pe eticheta produsului. Apare un avertisment dacă recoltatul e planificat prea devreme.'
              }
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              fullWidth
            />
          )}

          <TextField
            label="Cantitate minimă"
            required
            value={formState.minimumQuantity}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, minimumQuantity: event.target.value }))
            }
            disabled={submitting}
            error={Boolean(formErrors.minimumQuantity)}
            helperText={formErrors.minimumQuantity ?? 'Sub acest prag, stocul apare ca redus.'}
            slotProps={unitAdornment}
            fullWidth
          />

          {isCreate ? (
            <Alert severity="info">
              Stocul și prețul mediu vin din achiziții. După salvare se deschide fereastra în care
              înregistrezi prima achiziție.
            </Alert>
          ) : (
            <Alert severity="info">
              Stoc: {formatStockQuantity(resource.quantity)} {resourceUnitLabel(resource.unit)} ·
              preț mediu:{' '}
              {resource.price_per_unit > 0
                ? `${formatLei(resource.price_per_unit)} / ${resourceUnitLabel(resource.unit)}`
                : '–'}
              . Se schimbă prin achiziții, consumuri și inventar.
            </Alert>
          )}

          <TextField
            label="Notițe"
            value={formState.notes}
            onChange={(event) => setFormState((prev) => ({ ...prev, notes: event.target.value }))}
            disabled={submitting}
            error={Boolean(formErrors.notes)}
            helperText={formErrors.notes}
            fullWidth
            multiline
            minRows={3}
          />
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={close} color="inherit" disabled={submitting}>
          Anulează
        </Button>
        <Button onClick={handleSubmit} variant="contained" disabled={submitting}>
          {isCreate ? 'Creează' : 'Salvează'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
