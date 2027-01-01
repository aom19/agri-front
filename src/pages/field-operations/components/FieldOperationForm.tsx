import { useEffect, useMemo } from 'react'
import {
  Alert,
  Box,
  Chip,
  ListSubheader,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/ro'
import type { Field } from '../../../api/fields.api'
import type { Machine } from '../../../api/machine.api'
import type { Implement } from '../../../api/implement.api'
import type { Operator } from '../../../api/operator.api'
import type { OperationTemplate } from '../../../api/operation.api'
import { type OperationTypeValue } from '../../../schemas/operation.schema'
import { operationTypeMenuItems } from '../../../components/operationTypeMenuItems'
import type { FieldCrop } from '../../../api/crops.api'
import { cropWithVariety } from '../../crops/components/cropFormat'
import { useFieldOperationConflicts, useWorkChecks } from '../../../hooks/useFieldOperations'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { toNumber } from '../completion.helpers'
import { conflictParamsFromForm, describeConflict, workCheckParams } from '../conflict.helpers'
import WorkChecksAlert from './WorkChecksAlert'
import MissingCropAlert from './MissingCropAlert'
import PlannedStockAlert from './PlannedStockAlert'
import SeedPlan from './SeedPlan'
import SupportCrewsEditor from './SupportCrewsEditor'
import PlannedWeather from './PlannedWeather'
import { type FieldOperationStatus } from '../../../api/fieldOperation.api'
import {
  formatHa,
  formStatusOptions,
  isClosedOperation,
  supportCrewProblems,
  templateFits,
  type FieldOperationFormErrors,
  type FieldOperationFormMode,
  type FieldOperationFormState,
} from '../formState'
import { applyTemplateCrews, templateCrewRules } from '../crews'
import { machineTypeOptions } from '../../../schemas/machine.schema'
import { implementTypeOptions } from '../../../schemas/implement.schema'

/** „Combină, Tractor” din codurile tipurilor; „oricare” pentru listă goală. */
const typeLabels = (
  options: ReadonlyArray<{ label: string; value: string }>,
  values: string[] | undefined
) =>
  values?.length
    ? values.map((v) => options.find((o) => o.value === v)?.label ?? v).join(', ')
    : 'oricare'

type Props = {
  mode: FieldOperationFormMode
  state: FieldOperationFormState
  errors: FieldOperationFormErrors
  fields: Field[]
  operationTemplates: OperationTemplate[]
  machines: Machine[]
  implementItems: Implement[]
  operators: Operator[]
  /** Lipsește cât timp culturile se încarcă. */
  fieldCrops?: FieldCrop[]
  /** Lucrarea editată: nu intră în verificarea suprapunerilor cu ea însăși. */
  operationId?: number | null
  /** Statusul salvat al lucrării editate: una finalizată sau anulată are doar notele editabile (T133). */
  savedStatus?: FieldOperationStatus | null
  onChange: (next: FieldOperationFormState) => void
}

const statusLabels: Record<FieldOperationStatus, string> = {
  planned: 'Planificată',
  in_progress: 'În lucru',
  completed: 'Finalizată',
  canceled: 'Anulată',
}

export default function FieldOperationForm({
  mode,
  state,
  errors,
  fields,
  operationTemplates,
  machines,
  implementItems,
  operators,
  fieldCrops: loadedFieldCrops,
  operationId = null,
  savedStatus = null,
  onChange,
}: Props) {
  const readOnly = mode === 'view'
  const closed = mode === 'edit' && isClosedOperation(savedStatus)
  const locked = readOnly || closed
  // în vizualizare apare statusul salvat; altfel doar ce se poate alege din formular (T97)
  const statusOptions = readOnly ? [state.status] : formStatusOptions(mode, state.status)
  // Suprapunerile cu alte lucrări pe operator, mașină sau echipament: doar avertisment, salvarea
  // nu e blocată (orele planificate sunt estimări). Pornirea e cea refuzată de API.
  const conflictParamsNow = useMemo(
    () => (readOnly ? null : conflictParamsFromForm(state, operationId)),
    // doar câmpurile care contează: un obiect nou la fiecare randare ar reporni debounce-ul
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      readOnly,
      operationId,
      state.status,
      state.operator_id,
      state.machine_id,
      state.implement_id,
      state.support_crews,
      state.planned_start_at,
      state.planned_end_at,
    ]
  )
  // problemele echipajelor se arată după prima încercare de salvare (errors.support_crews)
  const crewProblems = useMemo(
    () => (errors.support_crews ? supportCrewProblems(state) : {}),
    [errors.support_crews, state]
  )
  const conflictParams = useDebouncedValue(conflictParamsNow, 400)
  const { data: conflicts } = useFieldOperationConflicts(conflictParams)
  const workCheckParamsNow = useMemo(
    () => (readOnly ? null : workCheckParams(state, operationId)),
    // la fel ca mai sus, doar câmpurile care contează
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      readOnly,
      operationId,
      state.status,
      state.field_id,
      state.field_crop_id,
      state.operation_template_id,
      state.operation_type,
      state.area_planned_ha,
      state.planned_start_at,
    ]
  )
  const { data: workChecks } = useWorkChecks(useDebouncedValue(workCheckParamsNow, 400))

  const selectedTemplate = useMemo(
    () =>
      state.operation_template_id
        ? (operationTemplates.find((t) => String(t.id) === state.operation_template_id) ?? null)
        : null,
    [operationTemplates, state.operation_template_id]
  )

  // Culturile terenului ales: cea deschisă e implicită; cele închise rămân disponibile pentru
  // lucrări introduse târziu. Data planificată nu influențează nimic.
  const fieldCrops = useMemo(() => loadedFieldCrops ?? [], [loadedFieldCrops])
  const fieldCropOptions = useMemo(
    () => fieldCrops.filter((fc) => fc.field_id === state.field_id),
    [fieldCrops, state.field_id]
  )
  const openCrop = useMemo(
    () => fieldCropOptions.find((fc) => fc.status === 'open') ?? null,
    [fieldCropOptions]
  )
  const closedCrops = useMemo(
    () => fieldCropOptions.filter((fc) => fc.status !== 'open'),
    [fieldCropOptions]
  )
  const selectedCrop = useMemo(
    () => fieldCropOptions.find((fc) => String(fc.id) === state.field_crop_id) ?? null,
    [fieldCropOptions, state.field_crop_id]
  )
  // la creare, cultura deschisă a terenului se preselectează când lista de culturi ajunge
  useEffect(() => {
    if (mode !== 'create' || state.field_crop_id || !openCrop) return
    onChange({ ...state, field_crop_id: String(openCrop.id) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, openCrop?.id, state.field_id])
  const templateOptions = useMemo(() => {
    if (!state.operation_type) return []
    // doar cele generale, ale culturii și ale hibridului ei (T150); cel deja salvat pe lucrare rămâne
    // vizibil și dacă între timp s-a schimbat hibridul
    const forType = operationTemplates.filter(
      (t) =>
        t.operation_type === state.operation_type &&
        (templateFits(t, selectedCrop) || String(t.id) === state.operation_template_id)
    )
    // întâi template-ul scris pentru hibridul terenului, apoi cel al culturii, apoi cele generale
    const rank = (t: OperationTemplate) => {
      if (!t.crop_id) return 2
      if (!selectedCrop || t.crop_id !== selectedCrop.crop_id) return 4
      if (!t.crop_variety_id) return 1
      return t.crop_variety_id === selectedCrop.variety_id ? 0 : 3
    }
    const tags: Record<number, (t: OperationTemplate) => string> = {
      0: (t) => `recomandat pentru ${t.crop_name} · ${t.crop_variety_name}`,
      1: (t) => `recomandat pentru ${t.crop_name ?? 'cultura curentă'}`,
      2: () => '',
      3: (t) =>
        `${selectedCrop?.variety_id ? 'pentru alt hibrid' : 'pentru hibridul'}: ${t.crop_variety_name}`,
      4: (t) =>
        `pentru ${[t.crop_name ?? 'altă cultură', t.crop_variety_name].filter(Boolean).join(' · ')}`,
    }
    return forType
      .map((template) => ({
        template,
        rank: rank(template),
        tag: tags[rank(template)](template),
      }))
      .sort((a, b) => a.rank - b.rank || a.template.name.localeCompare(b.template.name, 'ro'))
  }, [operationTemplates, state.operation_type, state.operation_template_id, selectedCrop])

  const crewRules = useMemo(() => templateCrewRules(selectedTemplate), [selectedTemplate])

  // Utilajele inactive sau în service nu se pot alege (lucrarea n-ar putea porni); cele deja
  // atribuite lucrării rămân în listă, ca valoarea aleasă să se vadă.
  const usableMachines = useMemo(() => {
    const chosen = new Set([state.machine_id, ...state.support_crews.map((c) => c.machine_id)])
    return machines.filter((m) => m.status === 'active' || chosen.has(String(m.id)))
  }, [machines, state.machine_id, state.support_crews])
  const usableImplements = useMemo(() => {
    const chosen = new Set([state.implement_id, ...state.support_crews.map((c) => c.implement_id)])
    return implementItems.filter((i) => i.status === 'active' || chosen.has(String(i.id)))
  }, [implementItems, state.implement_id, state.support_crews])

  const filteredMachines = useMemo(() => {
    if (!selectedTemplate?.machine_types || selectedTemplate.machine_types.length === 0) {
      return usableMachines
    }
    return usableMachines.filter((m) => selectedTemplate.machine_types!.includes(m.type))
  }, [usableMachines, selectedTemplate])

  const filteredImplements = useMemo(() => {
    if (!selectedTemplate?.implement_types || selectedTemplate.implement_types.length === 0) {
      return usableImplements
    }
    return usableImplements.filter((i) => selectedTemplate.implement_types!.includes(i.type))
  }, [usableImplements, selectedTemplate])

  const patch = <K extends keyof FieldOperationFormState>(
    key: K,
    value: FieldOperationFormState[K]
  ) => {
    onChange({ ...state, [key]: value })
  }

  // T105: lucrarea nu poate acoperi mai mult decât terenul
  const selectedFieldArea = fields.find((f) => f.id === state.field_id)?.area_ha ?? null

  const handleFieldChange = (value: string) => {
    const field = fields.find((f) => f.id === value)
    const nextArea =
      !state.area_planned_ha && field?.area_ha != null
        ? String(field.area_ha)
        : state.area_planned_ha
    const nextOpenCrop = fieldCrops.find((fc) => fc.field_id === value && fc.status === 'open')
    onChange({
      ...state,
      field_id: value,
      area_planned_ha: nextArea,
      field_crop_id: nextOpenCrop ? String(nextOpenCrop.id) : '',
      operation_template_id: templateFor(nextOpenCrop),
    })
  }

  // template-ul ales rămâne doar dacă se potrivește și noii culturi
  const templateFor = (crop: FieldCrop | undefined) =>
    selectedTemplate && !templateFits(selectedTemplate, crop) ? '' : state.operation_template_id

  const handleFieldCropChange = (value: string) => {
    const crop = fieldCropOptions.find((fc) => String(fc.id) === value)
    onChange({ ...state, field_crop_id: value, operation_template_id: templateFor(crop) })
  }

  // Schimbarea tipului scoate doar template-ul; utilajul, echipamentul și operatorul rămân
  // (fără template nu există restricții de tip).
  const handleOperationTypeChange = (value: OperationTypeValue) => {
    onChange({
      ...state,
      operation_type: value,
      operation_template_id: '',
    })
  }

  // Alegerea template-ului aduce rândurile de echipaj propuse; cele deja completate rămân.
  // Utilajul și echipamentul se scot doar dacă nu sunt de tipul cerut; operatorul rămâne.
  const handleTemplateChange = (value: string) => {
    const template = operationTemplates.find((t) => String(t.id) === value)
    const machine = machines.find((m) => String(m.id) === state.machine_id)
    const implement = implementItems.find((i) => String(i.id) === state.implement_id)
    onChange({
      ...state,
      operation_template_id: value,
      machine_id:
        machine && typeAllowed(template?.machine_types, machine.type) ? state.machine_id : '',
      implement_id:
        implement && typeAllowed(template?.implement_types, implement.type)
          ? state.implement_id
          : '',
      support_crews: applyTemplateCrews(state.support_crews, template),
    })
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ro">
      <Stack spacing={2}>
        {closed && (
          <Alert severity="info">
            {savedStatus === 'completed'
              ? 'Lucrarea e finalizată, iar consumul și orele ei sunt deja înregistrate. Se mai pot schimba doar notele.'
              : 'Lucrarea e anulată: se pot schimba doar notele. Ca să modifici altceva, treci-o pe „Planificată” și salvează, apoi editeaz-o din nou.'}
          </Alert>
        )}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            select
            fullWidth
            required
            label="Teren"
            value={state.field_id}
            onChange={(e) => handleFieldChange(e.target.value)}
            error={!!errors.field_id}
            helperText={errors.field_id}
            disabled={locked}
          >
            {fields.map((f) => (
              <MenuItem key={f.id} value={f.id}>
                {f.name}
                {f.area_ha != null ? ` • ${f.area_ha} ha` : ''}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            fullWidth
            required
            label="Tip operațiune"
            value={state.operation_type}
            onChange={(e) => handleOperationTypeChange(e.target.value as OperationTypeValue)}
            error={!!errors.operation_type}
            helperText={errors.operation_type}
            disabled={locked}
          >
            {operationTypeMenuItems()}
          </TextField>
        </Stack>

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            select
            fullWidth
            label="Template (opțional)"
            value={state.operation_template_id}
            onChange={(e) => handleTemplateChange(e.target.value)}
            helperText={
              !state.operation_type
                ? 'Alege întâi tipul operațiunii'
                : selectedCrop
                  ? `Doar cele generale și cele pentru ${cropWithVariety(selectedCrop)}`
                  : 'Lasă gol pentru operațiune manuală (fără template)'
            }
            disabled={locked || !state.operation_type}
          >
            <MenuItem value="">
              <em>Fără template (manual)</em>
            </MenuItem>
            {templateOptions.map(({ template, tag, rank }) => (
              <MenuItem key={template.id} value={String(template.id)}>
                {template.name}
                {tag ? (
                  <Typography
                    component="span"
                    sx={{
                      ml: 1,
                      fontSize: '0.72rem',
                      color: rank === 0 ? '#1a5c38' : 'text.secondary',
                      fontWeight: rank === 0 ? 700 : 400,
                    }}
                  >
                    · {tag}
                  </Typography>
                ) : null}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            fullWidth
            label="Status"
            value={state.status}
            onChange={(e) => patch('status', e.target.value as FieldOperationStatus)}
            disabled={readOnly || statusOptions.length < 2}
            helperText={
              readOnly
                ? undefined
                : 'Pornirea și finalizarea se fac din butoanele lucrării, ca să se înregistreze consumul și orele.'
            }
          >
            {statusOptions.map((s) => (
              <MenuItem key={s} value={s}>
                {statusLabels[s]}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        {state.field_id ? (
          <Stack spacing={1}>
            <TextField
              select
              fullWidth
              label="Cultură"
              value={state.field_crop_id}
              onChange={(e) => handleFieldCropChange(e.target.value)}
              disabled={locked}
              required
              error={!!errors.field_crop_id && !state.field_crop_id}
              helperText={
                selectedCrop
                  ? selectedCrop.status === 'open'
                    ? 'Cultura deschisă a terenului. Costul lucrării intră la ea.'
                    : 'Cultură închisă: folosește-o doar pentru lucrări introduse târziu.'
                  : locked
                    ? 'Lucrarea nu are cultură.'
                    : 'Lucrarea are nevoie de o cultură pe teren.'
              }
            >
              <ListSubheader>Deschisă · implicit</ListSubheader>
              {openCrop ? (
                <MenuItem value={String(openCrop.id)}>
                  {cropWithVariety(openCrop)}
                  <Chip size="small" color="success" label={openCrop.season_name} sx={{ ml: 1 }} />
                </MenuItem>
              ) : (
                <MenuItem disabled value="__none_open">
                  <em>Terenul nu are nicio cultură deschisă</em>
                </MenuItem>
              )}
              {closedCrops.length > 0 && (
                <ListSubheader>Închise · pentru lucrări introduse târziu</ListSubheader>
              )}
              {closedCrops.map((fc) => (
                <MenuItem key={fc.id} value={String(fc.id)}>
                  {cropWithVariety(fc)}
                  <Chip
                    size="small"
                    color={fc.status === 'compromised' ? 'warning' : 'default'}
                    label={`${fc.season_name} · ${fc.status === 'compromised' ? 'compromisă' : 'închisă'}`}
                    sx={{ ml: 1 }}
                  />
                </MenuItem>
              ))}
            </TextField>
            {loadedFieldCrops && !openCrop && !state.field_crop_id && !locked ? (
              <MissingCropAlert fieldId={state.field_id} />
            ) : null}
          </Stack>
        ) : null}

        {selectedTemplate?.operation_type === 'seeding' && !locked ? (
          <SeedPlan
            template={selectedTemplate}
            crop={selectedCrop}
            areaHa={toNumber(state.area_planned_ha)}
          />
        ) : null}

        {selectedTemplate?.resources?.length && !locked ? (
          <PlannedStockAlert
            template={selectedTemplate}
            areaHa={toNumber(state.area_planned_ha)}
            operationId={operationId}
          />
        ) : null}

        {selectedTemplate &&
        (selectedTemplate.machine_types?.length || selectedTemplate.implement_types?.length) ? (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Template-ul cere pentru echipajul principal: mașini{' '}
            {typeLabels(machineTypeOptions, selectedTemplate.machine_types)} • echipamente{' '}
            {typeLabels(implementTypeOptions, selectedTemplate.implement_types)}
          </Typography>
        ) : null}

        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: '0.95rem' }}>Echipajul principal</Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
            Utilajul, echipamentul și operatorul care fac lucrarea propriu-zisă.
          </Typography>
        </Box>

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            select
            fullWidth
            label="Mașină"
            value={state.machine_id}
            onChange={(e) => patch('machine_id', e.target.value)}
            disabled={locked}
          >
            <MenuItem value="">
              <em>Neatribuit</em>
            </MenuItem>
            {filteredMachines.map((m) => (
              <MenuItem key={m.id} value={String(m.id)}>
                {m.name} • {typeLabels(machineTypeOptions, [m.type])}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            fullWidth
            label="Echipament"
            value={state.implement_id}
            onChange={(e) => patch('implement_id', e.target.value)}
            disabled={locked}
          >
            <MenuItem value="">
              <em>Neatribuit</em>
            </MenuItem>
            {filteredImplements.map((i) => (
              <MenuItem key={i.id} value={String(i.id)}>
                {i.name} • {typeLabels(implementTypeOptions, [i.type])}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            select
            fullWidth
            label="Operator"
            value={state.operator_id}
            onChange={(e) => patch('operator_id', e.target.value)}
            disabled={locked}
          >
            <MenuItem value="">
              <em>Neatribuit</em>
            </MenuItem>
            {operators.map((o) => (
              <MenuItem key={o.id} value={String(o.id)}>
                {o.name}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            fullWidth
            label="Suprafață (ha)"
            type="number"
            value={state.area_planned_ha}
            onChange={(e) => patch('area_planned_ha', e.target.value)}
            error={!!errors.area_planned_ha}
            helperText={
              errors.area_planned_ha ??
              (selectedFieldArea != null
                ? `Cel mult ${formatHa(selectedFieldArea)} ha, cât are terenul`
                : 'Se completează automat din teren')
            }
            disabled={locked}
            slotProps={{
              htmlInput: { min: 0, step: '0.01', max: selectedFieldArea ?? undefined },
            }}
          />
        </Stack>

        <SupportCrewsEditor
          crews={state.support_crews}
          machines={usableMachines}
          implementItems={usableImplements}
          operators={operators}
          problems={crewProblems}
          rules={crewRules}
          readOnly={locked}
          onChange={(support_crews) => patch('support_crews', support_crews)}
        />

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <DateTimePicker
            label="Start planificat"
            value={state.planned_start_at ? dayjs(state.planned_start_at) : null}
            onChange={(v: Dayjs | null) =>
              patch('planned_start_at', v ? v.format('YYYY-MM-DDTHH:mm') : '')
            }
            disabled={locked}
            ampm={false}
            format="DD.MM.YYYY HH:mm"
            slotProps={{
              textField: {
                fullWidth: true,
                error: !!errors.planned_start_at,
                helperText: errors.planned_start_at,
              },
            }}
          />
          <DateTimePicker
            label="Sfârșit planificat"
            value={state.planned_end_at ? dayjs(state.planned_end_at) : null}
            onChange={(v: Dayjs | null) =>
              patch('planned_end_at', v ? v.format('YYYY-MM-DDTHH:mm') : '')
            }
            disabled={locked}
            ampm={false}
            format="DD.MM.YYYY HH:mm"
            minDateTime={state.planned_start_at ? dayjs(state.planned_start_at) : undefined}
            slotProps={{
              textField: {
                fullWidth: true,
                error: !!errors.planned_end_at,
                helperText: errors.planned_end_at,
              },
            }}
          />
        </Stack>

        {(state.status === 'planned' || state.status === 'in_progress') && (
          <PlannedWeather
            start={state.planned_start_at}
            end={state.planned_end_at}
            limits={selectedTemplate?.weather_limits}
            templateName={selectedTemplate?.name}
          />
        )}

        {!readOnly && <WorkChecksAlert checks={workChecks} />}

        {conflictParams && conflicts && conflicts.length > 0 ? (
          <Alert severity="warning">
            <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
              Intervalul se suprapune cu{' '}
              {conflicts.length === 1
                ? 'o lucrare care folosește'
                : `${conflicts.length} lucrări care folosesc`}{' '}
              aceleași resurse:
            </Typography>
            {conflicts.map((conflict) => (
              <Typography key={conflict.operation_id} sx={{ fontSize: '0.82rem' }}>
                {describeConflict(conflict)}
              </Typography>
            ))}
            <Typography sx={{ fontSize: '0.78rem', mt: 0.5 }}>
              {state.status === 'in_progress'
                ? 'Lucrarea e deja în lucru: nu poate primi o mașină, un echipament sau un operator aflat acum pe altă lucrare.'
                : 'Poți salva oricum; lucrarea nu va putea porni cât timp una dintre ele e în lucru.'}
            </Typography>
          </Alert>
        ) : null}

        <TextField
          fullWidth
          multiline
          minRows={3}
          label="Note"
          value={state.notes}
          onChange={(e) => patch('notes', e.target.value)}
          disabled={readOnly}
        />
      </Stack>
    </LocalizationProvider>
  )
}

function typeAllowed(allowed: string[] | null | undefined, type: string) {
  return !allowed || allowed.length === 0 || allowed.includes(type)
}
