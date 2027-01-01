import { useState } from 'react'
import {
  AddOutlined,
  DeleteOutlined,
  EditOutlined,
  SearchOutlined,
  VisibilityOutlined,
  RemoveCircleOutlined,
} from '@mui/icons-material'
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormHelperText,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { operationApi } from '../../api/operation.api'
import type {
  OperationTemplate,
  TemplateCrew,
  TemplateResourcePayload,
} from '../../api/operation.api'
import TemplateCrewsEditor from './components/TemplateCrewsEditor'
import TemplateWeatherLimitsEditor from './components/TemplateWeatherLimitsEditor'
import {
  EMPTY_WEATHER_LIMITS_FORM,
  weatherLimitsFromForm,
  weatherLimitsToForm,
  type WeatherLimitsForm,
} from './weatherLimits.helpers'
import { CREW_ROLE_LABELS, crewCountLabel } from '../field-operations/crews'
import { ModalConfirmAction } from '../../components'
import { useHasPermission } from '../../hooks/usePermissions'
import {
  useCreateOperationTemplate,
  useDeleteOperationTemplate,
  OPERATION_TEMPLATES_KEY,
  useUpdateOperationTemplate,
} from '../../hooks/useOperations'
import { useResources } from '../../hooks/useResources'
import { useCrops, useCropVarieties } from '../../hooks/useCrops'
import { resourceUnitLabel } from '../../schemas/resource.schema'
import {
  operationTemplateFormSchema,
  operationGroupLabel,
  operationTypeGroup,
  operationTypeLabel,
  type OperationTemplateFormErrors,
  type OperationTemplateFormValues,
  type OperationTypeValue,
} from '../../schemas/operation.schema'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { usePagedQuery } from '../../hooks/usePagedQuery'
import { usePagination } from '../../hooks/usePagination'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import TablePaginationBar from '../../components/TablePaginationBar'
import ResponsiveTable from '../../components/ResponsiveTable'
import { operationTypeMenuItems } from '../../components/operationTypeMenuItems'
import ListEmptyState from '../../components/ListEmptyState'

type FormMode = 'create' | 'edit' | 'view'

const machineTypeOptions = [
  { value: 'tractor', label: 'Tractor' },
  { value: 'combine', label: 'Combină' },
  { value: 'drone', label: 'Dronă' },
  { value: 'sprayer', label: 'Stropitoare' },
  { value: 'car', label: 'Mașină' },
  { value: 'small_truck', label: 'Camionetă' },
  { value: 'other', label: 'Altele' },
]

const implementTypeOptions = [
  { value: 'plow', label: 'Plug' },
  { value: 'disc_harrow', label: 'Disc' },
  { value: 'cultivator', label: 'Cultivator' },
  { value: 'seeder', label: 'Semănătoare' },
  { value: 'fertilizer_spreader', label: 'Fertilizator' },
  { value: 'sprayer', label: 'Stropitoare' },
  { value: 'trailer', label: 'Remorcă' },
  { value: 'header', label: 'Header' },
  { value: 'other', label: 'Altele' },
]

const initialFormState: OperationTemplateFormValues = {
  name: '',
  operationType: '',
  unit: 'ha',
  description: '',
  cropId: '',
  cropVarietyId: '',
}

type ResourceRow = {
  resource_id: number
  quantity_per_unit: string
  notes: string
}

export default function OperationTemplatesPage() {
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<FormMode>('create')
  const [selected, setSelected] = useState<OperationTemplate | null>(null)
  const [formState, setFormState] = useState<OperationTemplateFormValues>(initialFormState)
  const [formErrors, setFormErrors] = useState<OperationTemplateFormErrors>({})
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [toDelete, setToDelete] = useState<OperationTemplate | null>(null)

  // Related data in the form
  const [resourceRows, setResourceRows] = useState<ResourceRow[]>([])
  const [machineTypes, setMachineTypes] = useState<string[]>([])
  const [implementTypes, setImplementTypes] = useState<string[]>([])
  const [supportCrews, setSupportCrews] = useState<TemplateCrew[]>([])
  const [weatherLimits, setWeatherLimits] = useState<WeatherLimitsForm>(EMPTY_WEATHER_LIMITS_FORM)
  const [weatherLimitsError, setWeatherLimitsError] = useState<string>()

  const show = useNotificationStore((s) => s.show)
  const canWrite = useHasPermission('operations:write')

  // căutarea și paginarea se fac în API; la o căutare nouă tabelul revine la prima pagină
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const pagination = usePagination(debouncedSearch)
  const {
    data: templatesPage,
    isPending: templatesLoading,
    isPlaceholderData,
  } = usePagedQuery(OPERATION_TEMPLATES_KEY, operationApi.getTemplatesPage, {
    q: debouncedSearch,
    ...pagination.params,
  })
  const { data: resources } = useResources({}, useHasPermission('resources:read'))
  const canReadCrops = useHasPermission('crops:read')
  const { data: crops } = useCrops(canReadCrops)
  const { data: cropVarieties } = useCropVarieties({ include_archived: true }, canReadCrops)

  const createMutation = useCreateOperationTemplate()
  const updateMutation = useUpdateOperationTemplate()
  const deleteMutation = useDeleteOperationTemplate()

  const submitting = createMutation.isPending || updateMutation.isPending
  const isPending = templatesLoading

  const filtered = templatesPage?.items ?? []
  const searching = Boolean(debouncedSearch) || isPlaceholderData

  const openCreate = () => {
    setSelected(null)
    setFormMode('create')
    setFormState(initialFormState)
    setFormErrors({})
    setResourceRows([])
    setMachineTypes([])
    setImplementTypes([])
    setSupportCrews([])
    setWeatherLimits(EMPTY_WEATHER_LIMITS_FORM)
    setWeatherLimitsError(undefined)
    setFormOpen(true)
  }

  const applyTemplateToForm = (item: OperationTemplate, mode: FormMode) => {
    setSelected(item)
    setFormMode(mode)
    setFormState({
      name: item.name,
      operationType: item.operation_type,
      unit: item.unit,
      description: item.description,
      cropId: item.crop_id ? String(item.crop_id) : '',
      cropVarietyId: item.crop_variety_id ? String(item.crop_variety_id) : '',
    })
    setResourceRows(
      (item.resources ?? []).map((r) => ({
        resource_id: r.resource_id,
        quantity_per_unit: String(r.quantity_per_unit),
        notes: r.notes,
      }))
    )
    setMachineTypes(item.machine_types ?? [])
    setImplementTypes(item.implement_types ?? [])
    setSupportCrews(item.support_crews ?? [])
    setWeatherLimits(weatherLimitsToForm(item.weather_limits))
    setWeatherLimitsError(undefined)
    setFormErrors({})
    setFormOpen(true)
  }

  const openEdit = async (item: OperationTemplate) => {
    try {
      const full = await operationApi.getTemplateById(item.id)
      applyTemplateToForm(full, 'edit')
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut încărca template-ul.'), 'error')
    }
  }

  const openView = async (item: OperationTemplate) => {
    try {
      const full = await operationApi.getTemplateById(item.id)
      applyTemplateToForm(full, 'view')
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut încărca template-ul.'), 'error')
    }
  }

  const closeForm = () => {
    if (submitting) return
    setFormOpen(false)
    setFormErrors({})
  }

  const openDeleteDialog = (item: OperationTemplate) => {
    setToDelete(item)
    setDeleteOpen(true)
  }

  const closeDelete = () => {
    if (deleteMutation.isPending) return
    setDeleteOpen(false)
    setToDelete(null)
  }

  const addResourceRow = () => {
    setResourceRows((prev) => [...prev, { resource_id: 0, quantity_per_unit: '', notes: '' }])
  }

  const removeResourceRow = (index: number) => {
    setResourceRows((prev) => prev.filter((_, i) => i !== index))
  }

  const updateResourceRow = (index: number, field: keyof ResourceRow, value: string | number) => {
    setResourceRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    )
  }

  const handleSubmit = async () => {
    const validation = operationTemplateFormSchema.safeParse(formState)
    const limits = weatherLimitsFromForm(weatherLimits)
    setWeatherLimitsError(limits.error)
    if (limits.error && validation.success) {
      show('Verifică pragurile de vreme.', 'warning')
      return
    }
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors
      const nextErrors: OperationTemplateFormErrors = {}
      if (fieldErrors.name?.[0]) nextErrors.name = fieldErrors.name[0]
      if (fieldErrors.operationType?.[0]) nextErrors.operationType = fieldErrors.operationType[0]
      if (fieldErrors.unit?.[0]) nextErrors.unit = fieldErrors.unit[0]
      if (fieldErrors.description?.[0]) nextErrors.description = fieldErrors.description[0]
      setFormErrors(nextErrors)
      show('Verifică datele introduse.', 'warning')
      return
    }

    setFormErrors({})

    const resPayload: TemplateResourcePayload[] = resourceRows
      .filter((r) => r.resource_id > 0 && r.quantity_per_unit)
      .map((r) => ({
        resource_id: r.resource_id,
        quantity_per_unit: Number(r.quantity_per_unit),
        notes: r.notes,
      }))

    const payload = {
      operation_type: validation.data.operationType,
      name: validation.data.name,
      description: validation.data.description,
      unit: validation.data.unit,
      crop_id: validation.data.cropId ? Number(validation.data.cropId) : null,
      crop_variety_id:
        validation.data.cropId && validation.data.cropVarietyId
          ? Number(validation.data.cropVarietyId)
          : null,
      resources: resPayload,
      machine_types: machineTypes,
      implement_types: implementTypes,
      support_crews: supportCrews,
      weather_limits: limits.limits,
    }

    try {
      if (formMode === 'create') {
        await createMutation.mutateAsync(payload)
        show('Template-ul a fost creat.', 'success')
      } else if (formMode === 'edit' && selected) {
        await updateMutation.mutateAsync({ id: selected.id, payload })
        show('Template-ul a fost actualizat.', 'success')
      }
      setFormOpen(false)
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut salva template-ul.'), 'error')
    }
  }

  const handleDeleteConfirm = async () => {
    if (!toDelete) return
    try {
      await deleteMutation.mutateAsync(toDelete.id)
      show('Template-ul a fost șters.', 'success')
      closeDelete()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut șterge template-ul.'), 'error')
    }
  }

  const isView = formMode === 'view'
  // la un template pentru o cultură sau un hibrid apar doar semințele lor (T151); una aleasă deja
  // rămâne în listă, ca greșeala să se vadă
  const resourceOptions = (selectedId: number) =>
    (resources ?? []).filter((r) => {
      if (r.id === selectedId || r.crop_variety_id == null || !formState.cropId) return true
      if (formState.cropVarietyId) return r.crop_variety_id === Number(formState.cropVarietyId)
      const variety = (cropVarieties ?? []).find((v) => v.id === r.crop_variety_id)
      return variety == null || variety.crop_id === Number(formState.cropId)
    })
  // hibrizii culturii alese; cel arhivat apare doar dacă template-ul îl are deja
  const varietyOptions = (cropVarieties ?? []).filter(
    (variety) =>
      variety.crop_id === Number(formState.cropId) &&
      (!variety.archived || String(variety.id) === formState.cropVarietyId)
  )

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1.5 }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Template-uri operațiuni
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Rețete de operațiuni cu resurse necesare și echipament compatibil.
          </Typography>
        </Box>

        {canWrite && (
          <Button variant="contained" startIcon={<AddOutlined />} onClick={openCreate}>
            Template nou
          </Button>
        )}
      </Stack>

      <Box sx={{ mb: 2 }}>
        <TextField
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          label="Caută template"
          placeholder="după nume sau tip operațiune"
          fullWidth
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>

      {isPending ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <Card>
          <CardContent>
            <TableContainer>
              <ResponsiveTable cardsBelow="lg">
                <TableHead>
                  <TableRow>
                    <TableCell>
                      <Typography sx={{ fontWeight: 700 }}>Nume</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontWeight: 700 }}>Tip operațiune</Typography>
                    </TableCell>
                    <TableCell>
                      <Tooltip title="Unitatea de lucru la care se raportează consumurile de resurse (ex: ha, km, buc).">
                        <Typography sx={{ fontWeight: 700, cursor: 'help' }}>
                          Unitate de lucru
                        </Typography>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontWeight: 700 }}>Cultură</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontWeight: 700 }}>Resurse consumate</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography sx={{ fontWeight: 700 }}>Acțiuni</Typography>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell>
                        {item.name}
                        {(item.support_crews?.length ?? 0) > 0 && (
                          <Typography
                            component="div"
                            sx={{ fontSize: '0.75rem', color: 'text.secondary' }}
                          >
                            +{' '}
                            {item
                              .support_crews!.map(
                                (crew) =>
                                  `${CREW_ROLE_LABELS[crew.role].toLowerCase()} ${crewCountLabel(crew.min_count, crew.max_count)}`
                              )
                              .join(', ')}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {operationTypeLabel(item.operation_type) || '—'}
                        {operationTypeGroup(item.operation_type) && (
                          <Typography
                            component="div"
                            sx={{ fontSize: '0.75rem', color: 'text.secondary' }}
                          >
                            {operationGroupLabel(operationTypeGroup(item.operation_type))}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{item.unit}</TableCell>
                      <TableCell>
                        {item.crop_name ? (
                          <Chip
                            size="small"
                            label={
                              item.crop_variety_name
                                ? `${item.crop_name} · ${item.crop_variety_name}`
                                : item.crop_name
                            }
                            sx={{ bgcolor: '#e8f5ee', color: '#1a5c38', fontWeight: 600 }}
                          />
                        ) : (
                          <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
                            Generic
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.resources && item.resources.length > 0 ? (
                          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                            {item.resources.slice(0, 3).map((r) => (
                              <Chip
                                key={r.id}
                                size="small"
                                variant="outlined"
                                // într-un card îngust, numele lung trece pe rândul următor
                                sx={{
                                  height: 'auto',
                                  minHeight: 24,
                                  '& .MuiChip-label': {
                                    whiteSpace: 'normal',
                                    overflowWrap: 'anywhere',
                                  },
                                }}
                                label={`${r.resource?.name ?? r.resource_id}: ${[r.quantity_per_unit, resourceUnitLabel(r.resource?.unit)].filter(Boolean).join(' ')}/${item.unit}`}
                              />
                            ))}
                            {item.resources.length > 3 && (
                              <Chip size="small" label={`+${item.resources.length - 3}`} />
                            )}
                          </Stack>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Vezi detalii">
                          <IconButton size="small" onClick={() => openView(item)}>
                            <VisibilityOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {canWrite && (
                          <Tooltip title="Editează">
                            <IconButton size="small" onClick={() => openEdit(item)}>
                              <EditOutlined fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canWrite && (
                          <Tooltip title="Șterge">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => openDeleteDialog(item)}
                            >
                              <DeleteOutlined fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                          <ListEmptyState
                            emptyText="Nu există template-uri de operațiuni încă."
                            onReset={searching ? () => setSearch('') : undefined}
                          />
                        </Box>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </ResponsiveTable>
            </TableContainer>
            <TablePaginationBar pagination={pagination} total={templatesPage?.total} />
          </CardContent>
        </Card>
      )}

      {/* Form Dialog */}
      <Dialog open={formOpen} onClose={closeForm} fullWidth maxWidth="md">
        <DialogTitle>
          {formMode === 'create'
            ? 'Creează template operațiune'
            : formMode === 'edit'
              ? 'Editează template operațiune'
              : 'Detalii template'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 0.5 }}>
            {/* Basic fields */}
            <TextField
              label="Nume"
              required
              value={formState.name}
              onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
              disabled={submitting || isView}
              error={Boolean(formErrors.name)}
              helperText={formErrors.name}
              fullWidth
            />

            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <FormControl fullWidth error={Boolean(formErrors.operationType)}>
                <InputLabel id="op-type-label">Tip operațiune *</InputLabel>
                <Select
                  labelId="op-type-label"
                  label="Tip operațiune *"
                  value={formState.operationType}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      operationType: e.target.value as OperationTypeValue,
                    }))
                  }
                  disabled={submitting || isView}
                >
                  {operationTypeMenuItems()}
                </Select>
                {formErrors.operationType && (
                  <FormHelperText>{formErrors.operationType}</FormHelperText>
                )}
              </FormControl>

              <TextField
                label="Unitate de lucru"
                required
                value={formState.unit}
                onChange={(e) => setFormState((p) => ({ ...p, unit: e.target.value }))}
                disabled={submitting || isView}
                error={Boolean(formErrors.unit)}
                helperText={
                  formErrors.unit || 'Unitatea la care se raportează consumurile (ex: ha, km, buc).'
                }
                fullWidth
              />
            </Stack>

            <TextField
              select
              label="Cultură recomandată (opțional)"
              value={formState.cropId}
              onChange={(e) =>
                setFormState((p) => ({ ...p, cropId: e.target.value, cropVarietyId: '' }))
              }
              disabled={submitting || isView}
              helperText="Template-ul apare primul la operațiunile de pe terenurile cu această cultură."
              fullWidth
            >
              <MenuItem value="">
                <em>Generic (orice cultură)</em>
              </MenuItem>
              {(crops ?? []).map((crop) => (
                <MenuItem key={crop.id} value={String(crop.id)}>
                  {crop.name}
                </MenuItem>
              ))}
            </TextField>

            {varietyOptions.length > 0 && (
              <TextField
                select
                label="Hibrid / soi (opțional)"
                value={formState.cropVarietyId}
                onChange={(e) => setFormState((p) => ({ ...p, cropVarietyId: e.target.value }))}
                disabled={submitting || isView}
                helperText="Pentru tratamente sau norme care diferă de la un hibrid la altul: template-ul apare primul pe terenurile semănate cu el."
                fullWidth
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
              >
                <MenuItem value="">
                  <em>Toți hibrizii culturii</em>
                </MenuItem>
                {varietyOptions.map((variety) => (
                  <MenuItem key={variety.id} value={String(variety.id)}>
                    {variety.name}
                    {variety.archived ? ' · arhivat' : ''}
                  </MenuItem>
                ))}
              </TextField>
            )}

            <TextField
              label="Descriere"
              value={formState.description}
              onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
              disabled={submitting || isView}
              multiline
              rows={2}
              fullWidth
            />

            {/* Machine Types */}
            <Divider />
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Echipajul principal
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Utilajul și echipamentul care fac lucrarea. Lucrările din acest template acceptă
                doar tipurile alese; fără tipuri, orice utilaj.
              </Typography>
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
              Tipuri de mașini compatibile
            </Typography>
            <Autocomplete
              multiple
              value={machineTypes}
              onChange={(_, newValue) => setMachineTypes(newValue)}
              options={machineTypeOptions.map((o) => o.value)}
              getOptionLabel={(val) =>
                machineTypeOptions.find((o) => o.value === val)?.label ?? val
              }
              disabled={submitting || isView}
              renderValue={(value, getItemProps) =>
                value.map((option, index) => (
                  <Chip
                    size="small"
                    label={machineTypeOptions.find((o) => o.value === option)?.label ?? option}
                    {...getItemProps({ index })}
                    key={option}
                  />
                ))
              }
              renderInput={(params) => (
                <TextField {...params} placeholder="Selectează tipuri de mașini" />
              )}
            />

            {/* Implement Types */}
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
              Tipuri de echipament compatibile
            </Typography>
            <Autocomplete
              multiple
              value={implementTypes}
              onChange={(_, newValue) => setImplementTypes(newValue)}
              options={implementTypeOptions.map((o) => o.value)}
              getOptionLabel={(val) =>
                implementTypeOptions.find((o) => o.value === val)?.label ?? val
              }
              disabled={submitting || isView}
              renderValue={(value, getItemProps) =>
                value.map((option, index) => (
                  <Chip
                    size="small"
                    label={implementTypeOptions.find((o) => o.value === option)?.label ?? option}
                    {...getItemProps({ index })}
                    key={option}
                  />
                ))
              }
              renderInput={(params) => (
                <TextField {...params} placeholder="Selectează tipuri de echipament" />
              )}
            />

            <Divider />
            <TemplateCrewsEditor
              crews={supportCrews}
              disabled={submitting || isView}
              onChange={setSupportCrews}
            />

            <Divider />
            <TemplateWeatherLimitsEditor
              value={weatherLimits}
              error={weatherLimitsError}
              disabled={submitting || isView}
              onChange={setWeatherLimits}
            />

            {/* Template Resources */}
            <Divider />
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Resurse necesare (per {formState.unit || 'unitate'})
              </Typography>
              {!isView && (
                <Button size="small" startIcon={<AddOutlined />} onClick={addResourceRow}>
                  Adaugă resursă
                </Button>
              )}
            </Stack>

            <Typography variant="body2" color="text.secondary" sx={{ mt: -1.5 }}>
              Normele de consum se folosesc la estimări și la finalizare. Combustibilul e opțional:
              consumul real vine din alimentări, iar norma rămâne pentru comparație.
            </Typography>

            {resourceRows.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                Nicio resursă adăugată.
              </Typography>
            )}

            {resourceRows.map((row, idx) => (
              <Stack
                key={idx}
                direction={{ xs: 'column', md: 'row' }}
                spacing={1.5}
                // alignItems="flex-start"
              >
                <FormControl sx={{ minWidth: 200, flex: 1 }}>
                  <InputLabel id={`res-label-${idx}`}>Resursă</InputLabel>
                  <Select
                    labelId={`res-label-${idx}`}
                    label="Resursă"
                    value={row.resource_id || ''}
                    onChange={(e) => updateResourceRow(idx, 'resource_id', Number(e.target.value))}
                    disabled={submitting || isView}
                    size="small"
                  >
                    {resourceOptions(row.resource_id).map((r) => (
                      <MenuItem key={r.id} value={r.id}>
                        {r.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  label={`Cantitate / ${formState.unit || 'unitate'}`}
                  value={row.quantity_per_unit}
                  onChange={(e) => updateResourceRow(idx, 'quantity_per_unit', e.target.value)}
                  disabled={submitting || isView}
                  size="small"
                  sx={{ width: 150 }}
                  type="number"
                />
                <TextField
                  label="Note"
                  value={row.notes}
                  onChange={(e) => updateResourceRow(idx, 'notes', e.target.value)}
                  disabled={submitting || isView}
                  size="small"
                  sx={{ flex: 1 }}
                />
                {!isView && (
                  <IconButton color="error" onClick={() => removeResourceRow(idx)} size="small">
                    <RemoveCircleOutlined />
                  </IconButton>
                )}
              </Stack>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeForm} disabled={submitting}>
            {isView ? 'Închide' : 'Anulează'}
          </Button>
          {!isView && (
            <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
              {submitting ? (
                <CircularProgress size={20} />
              ) : formMode === 'create' ? (
                'Creează'
              ) : (
                'Salvează'
              )}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Delete Confirm */}
      <ModalConfirmAction
        open={deleteOpen}
        title="Șterge template"
        description={`Sigur vrei să ștergi template-ul „${toDelete?.name}"?`}
        confirmText="Șterge"
        onConfirm={handleDeleteConfirm}
        onClose={closeDelete}
        loading={deleteMutation.isPending}
      />
    </Box>
  )
}
