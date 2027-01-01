import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AgricultureOutlined,
  ArrowBackOutlined,
  BuildOutlined,
  CheckCircleOutlineOutlined,
  CloseOutlined,
  EditOutlined,
  EngineeringOutlined,
  EventOutlined,
  GrassOutlined,
  GroupsOutlined,
  Inventory2Outlined,
  NotesOutlined,
  PauseCircleOutlineOutlined,
  PlayArrowOutlined,
  PrecisionManufacturingOutlined,
  RouteOutlined,
  TaskAltOutlined,
  WarningAmberOutlined,
  LocalGasStationOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import type { FieldOperationStatus } from '../../api/fieldOperation.api'
import {
  useFieldOperation,
  useStartChecks,
  useStartFieldOperation,
} from '../../hooks/useFieldOperations'
import { isQueued, offlineLabel, QUEUED_MESSAGE } from '../../offline/offlineActions'
import { useHasPermission } from '../../hooks/usePermissions'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { FieldMapModal } from '../fields/components'
import CompleteOperationDialog from './components/CompleteOperationDialog'
import StopForTodayDialog from './components/StopForTodayDialog'
import WorkSessionsCard from './components/WorkSessionsCard'
import { operationStatusLabel } from './status'
import { estimatedWorkTime, formatHours, getOverdueMs } from './schedule'
import { fuelPerHaLabel, fuelUsedLabel } from './fuel'
import { formatDateTime, formatTime } from '../../utils/dateFormat'
import WorkHarvestCard from './components/WorkHarvestCard'
import WorkChecksAlert from './components/WorkChecksAlert'
import OperationConflictChip from './components/OperationConflictChip'
import WeatherWarningChip from './components/WeatherWarningChip'
import { useWeatherWarnings } from '../../hooks/useWeather'
import { conflictSharedLabel } from './conflict.helpers'
import { CREW_ROLE_LABELS, crewOfOperator, operationCrews, type CrewView } from './crews'
import { operationProgress } from './progress'
import { useProfile } from '../../hooks/useProfile'
import { formatStockQuantity } from '../../utils/stockMovements'

function formatMinutes(minutes: number | null | undefined) {
  if (minutes == null || minutes <= 0) return '-'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  if (rest === 0) return `${hours} h`
  return `${hours} h ${rest} min`
}

function formatMetric(value: number | null | undefined, suffix: string, digits = 2) {
  if (value == null) return '-'
  return `${new Intl.NumberFormat('ro-RO', { maximumFractionDigits: digits }).format(value)} ${suffix}`
}

function statusTone(status: FieldOperationStatus) {
  if (status === 'in_progress') return { color: '#92400e', bg: '#fef3c7' }
  if (status === 'completed') return { color: '#166534', bg: '#dcfce7' }
  if (status === 'canceled') return { color: '#475569', bg: '#e2e8f0' }
  return { color: '#075985', bg: '#e0f2fe' }
}

function assetStatusLabel(status: string | null | undefined) {
  if (status === 'active') return 'Activ'
  if (status === 'maintenance') return 'În mentenanță'
  if (status === 'inactive') return 'Inactiv'
  return 'Necunoscut'
}

function assetStatusTone(status: string | null | undefined) {
  if (status === 'maintenance') return { color: '#92400e', bg: '#fef3c7', border: '#f59e0b' }
  if (status === 'inactive') return { color: '#991b1b', bg: '#fee2e2', border: '#ef4444' }
  return { color: '#475569', bg: '#e2e8f0', border: '#94a3b8' }
}

type ResourceIssue = {
  resource: string
  status: string
  statusLabel: string
}

function getResourceIssue(
  resource: string,
  status: string | null | undefined
): ResourceIssue | null {
  if (!status || status === 'active') return null
  return { resource, status, statusLabel: assetStatusLabel(status) }
}

function formatDuration(
  startValue: string | null | undefined,
  endValue: string | null | undefined
) {
  if (!startValue || !endValue) return '-'
  const start = new Date(startValue)
  const end = new Date(endValue)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '-'

  const minutesTotal = Math.round((end.getTime() - start.getTime()) / 60000)
  if (minutesTotal <= 0) return '-'

  const hours = Math.floor(minutesTotal / 60)
  const minutes = minutesTotal % 60
  if (hours === 0) return `${minutes} min`
  if (minutes === 0) return `${hours} h`
  return `${hours} h ${minutes} min`
}

type ResourceDialogData = {
  label: string
  title: string
  details: { label: string; value: string }[]
}

function InfoTile({
  icon,
  label,
  value,
  issue,
  onClick,
}: {
  icon: React.ElementType
  label: string
  value: string
  issue?: ResourceIssue | null
  onClick?: () => void
}) {
  const Icon = icon
  const issueTone = issue ? assetStatusTone(issue.status) : null
  return (
    <Paper
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(event) => {
        if (!onClick) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      }}
      sx={{
        p: 2,
        borderRadius: '18px',
        border: '1px solid rgba(24,63,45,0.08)',
        boxShadow: 'none',
        bgcolor: '#ffffff',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 160ms ease, border-color 160ms ease, background-color 160ms ease',
        '&:hover': onClick
          ? {
              transform: 'translateY(-2px)',
              borderColor: 'rgba(26,92,56,0.24)',
              bgcolor: '#fbfdfb',
            }
          : undefined,
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '12px',
            bgcolor: '#eef7f1',
            color: '#1a5c38',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>{label}</Typography>
          <Typography sx={{ fontWeight: 800, color: '#0d1f17', overflowWrap: 'anywhere' }}>
            {value}
          </Typography>
          {issue && issueTone && (
            <Chip
              size="small"
              label={issue.statusLabel}
              sx={{
                mt: 0.75,
                height: 22,
                bgcolor: issueTone.bg,
                color: issueTone.color,
                border: `1px solid ${issueTone.border}`,
                fontWeight: 800,
              }}
            />
          )}
        </Box>
      </Stack>
    </Paper>
  )
}

/** Un rând din lista echipajelor: rolul, utilajul cu echipamentul și operatorul. */
function CrewRow({ crew }: { crew: CrewView }) {
  const assets = [crew.machineName, crew.implementName].filter(Boolean).join(' + ')
  const issues = [
    getResourceIssue('Utilaj', crew.machineStatus),
    getResourceIssue('Echipament', crew.implementStatus),
  ].filter((issue): issue is ResourceIssue => Boolean(issue))
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={{ xs: 0.5, sm: 1.5 }}
      sx={{
        p: 1.25,
        borderRadius: '14px',
        bgcolor: crew.role === 'main' ? '#eef7f1' : '#f5f8f5',
        alignItems: { xs: 'flex-start', sm: 'center' },
      }}
    >
      <Chip
        size="small"
        label={CREW_ROLE_LABELS[crew.role]}
        color={crew.role === 'main' ? 'success' : 'default'}
        sx={{ fontWeight: 800, minWidth: 104 }}
      />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontWeight: 800, fontSize: '0.9rem' }}>
          {assets || 'Fără utilaj'}
        </Typography>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
          {crew.operatorName ?? 'Operator neatribuit'}
        </Typography>
      </Box>
      {issues.map((issue) => {
        const issueTone = assetStatusTone(issue.status)
        return (
          <Chip
            key={issue.resource}
            size="small"
            label={`${issue.resource}: ${issue.statusLabel}`}
            sx={{ bgcolor: issueTone.bg, color: issueTone.color, fontWeight: 800 }}
          />
        )
      })}
    </Stack>
  )
}

export default function FieldOperationDetailPage() {
  const params = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { show } = useNotificationStore()
  const canWrite = useHasPermission('field_operations:write')
  // pornirea și finalizarea țin de aceeași permisiune: operatorul execută lucrarea, nu o planifică
  const canExecute = useHasPermission('field_operations:execute')
  // pagina terenului (T48) e pentru cine vede terenurile; operatorul vede doar harta lui
  const canReadFields = useHasPermission('fields:read')
  const id = params.id ? Number(params.id) : null
  const { data: operation, isPending, isError } = useFieldOperation(Number.isFinite(id) ? id : null)
  const startOperation = useStartFieldOperation()
  // Confirmarea de dinainte de start nu se salvează: mașina și echipamentul sunt verificate
  // oricum de API la pornire.
  const [startConfirmed, setStartConfirmed] = useState(false)
  const [selectedResource, setSelectedResource] = useState<ResourceDialogData | null>(null)
  const [fieldMapOpen, setFieldMapOpen] = useState(false)
  const canWriteCrops = useHasPermission('crops:write')
  const [completeOpen, setCompleteOpen] = useState(false)
  const { data: startChecks } = useStartChecks(
    operation?.status === 'planned' ? operation.id : null
  )
  const [stopOpen, setStopOpen] = useState(false)

  const active = operation?.status === 'planned' || operation?.status === 'in_progress'
  const { data: weatherWarnings } = useWeatherWarnings(canWrite && active)
  const weatherWarning = weatherWarnings?.find((w) => w.field_operation_id === operation?.id)

  const progress = operationProgress(operation)
  const tone = statusTone(operation?.status ?? 'planned')
  const fieldGeometry = operation?.field_geometry
  const operationMapFields = useMemo(
    () =>
      operation && fieldGeometry
        ? [{ id: operation.field_id, name: operation.field_name, geometry: fieldGeometry }]
        : [],
    [operation, fieldGeometry]
  )
  const machineIssue = getResourceIssue('Mașină', operation?.machine_status)
  const implementIssue = getResourceIssue('Echipament', operation?.implement_status)
  // utilajele de sprijin pornesc odată cu lucrarea, deci și ele trebuie să fie active
  const supportIssues = (operation?.support_crews ?? []).flatMap((crew) => [
    getResourceIssue(`Utilaj ${crew.machine_name ?? ''}`.trim(), crew.machine_status),
    getResourceIssue(`Echipament ${crew.implement_name ?? ''}`.trim(), crew.implement_status),
  ])
  const resourceIssues = [machineIssue, implementIssue, ...supportIssues].filter(
    (issue): issue is ResourceIssue => Boolean(issue)
  )
  const { data: profile } = useProfile()
  const userId = profile?.user_id
  const crews = operation ? operationCrews(operation) : []
  const myCrew = operation ? crewOfOperator(operation, userId) : null
  // operatorul unui echipaj de sprijin vede lucrarea, dar n-o pornește și n-o finalizează
  const supportOnly = myCrew != null && myCrew.role !== 'main'
  // o lucrare în lucru care folosește aceleași resurse blochează pornirea (API-ul o refuză cu 409)
  // doar cele la care se lucrează acum: o lucrare pe mai multe zile oprită pentru azi nu blochează
  const busyConflicts = (operation?.conflicts ?? []).filter(
    (c) => c.status === 'in_progress' && c.working !== false
  )
  const startBlocked = resourceIssues.length > 0 || busyConflicts.length > 0
  const operationPlanned = operation?.status === 'planned'
  const operationStarted = operation?.status === 'in_progress'
  const showActions = (operationPlanned || operationStarted) && canExecute && !supportOnly
  // T60: în lucru, cu ziua de lucru deschisă („lucrez acum”) sau oprită pentru azi
  const workingNow = operationStarted && Boolean(operation?.open_session_started_at)
  const pausedForToday = operationStarted && !workingNow
  const multiDay = Boolean(operation?.multi_day)
  const fuelPerHa = operation ? fuelPerHaLabel(operation) : null

  const openResourceDialog = (resource: ResourceDialogData) => {
    setSelectedResource(resource)
  }

  const startFieldOperation = () => {
    if (!operation) return

    const resuming = operation.status === 'in_progress'
    startOperation.mutate(
      { id: operation.id, label: offlineLabel('Încep lucrul', operation) },
      {
        onSuccess: (result) =>
          isQueued(result)
            ? show(QUEUED_MESSAGE, 'warning')
            : show(resuming ? 'Ai reluat lucrul. Spor!' : 'Lucrarea a fost pornită.', 'success'),
        onError: (error) => show(getApiErrorMessage(error, 'Nu am putut porni lucrarea.'), 'error'),
      }
    )
  }

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={30} />
      </Box>
    )
  }

  if (isError || !operation) {
    return (
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/field-operations')}>
          Înapoi
        </Button>
        <Paper sx={{ mt: 2, p: 3, textAlign: 'center' }}>
          Operațiunea nu a fost găsită sau nu ai acces la ea.
        </Paper>
      </Box>
    )
  }

  return (
    <Box
      sx={{
        mx: { xs: -2, md: -3 },
        my: { xs: -2, md: -3 },
        minHeight: 'calc(100vh - 112px)',
        p: { xs: 2, md: 3 },
        background: 'linear-gradient(135deg, #f3f7f0 0%, #eef4eb 45%, #fbf4e4 100%)',
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
        <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/field-operations')}>
          Înapoi la lucrări
        </Button>
        {canWrite && (
          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            onClick={() => navigate(`/field-operations/${operation.id}/edit`)}
          >
            Editează
          </Button>
        )}
      </Stack>

      <Paper
        sx={{
          p: { xs: 2.5, md: 4 },
          borderRadius: '28px',
          overflow: 'hidden',
          position: 'relative',
          bgcolor: '#123524',
          color: '#ffffff',
          boxShadow: '0 24px 60px rgba(16,42,29,0.18)',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            opacity: 0.22,
            backgroundImage:
              'url(https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1600&q=80)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
        <Stack sx={{ position: 'relative', zIndex: 1 }} spacing={3}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
          >
            <Box>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}
              >
                <Chip
                  label={operationStatusLabel(operation)}
                  sx={{ bgcolor: tone.bg, color: tone.color, fontWeight: 800 }}
                />
                {getOverdueMs(operation) > 0 && (
                  <Chip
                    label={`Depășit cu ${formatHours(operation.overdue_hours)}`}
                    sx={{ bgcolor: '#fef2f2', color: '#b91c1c', fontWeight: 800 }}
                  />
                )}
                <Box sx={{ bgcolor: '#fff', borderRadius: '16px' }}>
                  <OperationConflictChip conflicts={operation.conflicts} />
                </Box>
                {weatherWarning && (
                  <Box sx={{ bgcolor: '#fff', borderRadius: '16px' }}>
                    <WeatherWarningChip warning={weatherWarning} />
                  </Box>
                )}
                {operation.refueled_today_l != null &&
                  (operation.status === 'planned' || operation.status === 'in_progress') && (
                    <Chip
                      icon={<LocalGasStationOutlined />}
                      label={
                        operation.refueled_today_l > 0
                          ? `Alimentat azi: ${formatStockQuantity(operation.refueled_today_l)} L`
                          : 'Fără alimentare azi'
                      }
                      sx={{ bgcolor: '#fff', fontWeight: 600 }}
                    />
                  )}
              </Stack>
              <Typography
                sx={{ fontWeight: 900, fontSize: { xs: '2rem', md: '3.2rem' }, lineHeight: 1.05 }}
              >
                {operation.field_name}
              </Typography>
              <Typography sx={{ color: 'rgba(255,255,255,0.86)', mt: 1, fontSize: '1.05rem' }}>
                {operation.operation_type_name} ·{' '}
                {formatDateTime(operation.planned_start_at, 'Neplanificat')}
              </Typography>
            </Box>
            <Paper
              sx={{ p: 2, borderRadius: '20px', minWidth: 210, bgcolor: 'rgba(255,255,255,0.94)' }}
            >
              <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                Timp estimat
              </Typography>
              <Typography sx={{ color: '#123524', fontWeight: 900, fontSize: '1.7rem' }}>
                {estimatedWorkTime(operation) ??
                  formatDuration(operation.planned_start_at, operation.planned_end_at)}
              </Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
                {formatTime(operation.planned_start_at)} - {formatTime(operation.planned_end_at)}
                {operation.work_hours_per_day
                  ? ` · program ${formatHours(operation.work_hours_per_day)}/zi`
                  : ''}
              </Typography>
              {(operation.worked_hours ?? 0) > 0 && (
                <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
                  Lucrat: {formatHours(operation.worked_hours)}
                </Typography>
              )}
            </Paper>
          </Stack>

          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
              <Typography sx={{ color: 'rgba(255,255,255,0.78)', fontSize: '0.82rem' }}>
                Progres lucrare
              </Typography>
              <Typography sx={{ fontWeight: 900 }}>{progress}%</Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                height: 9,
                borderRadius: 5,
                bgcolor: 'rgba(255,255,255,0.22)',
                '& .MuiLinearProgress-bar': { bgcolor: '#b9f6ca', borderRadius: 5 },
              }}
            />
          </Box>
        </Stack>
      </Paper>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2.5} sx={{ mt: 2.5 }}>
        <Box sx={{ flex: 1.2, minWidth: 0 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 1.5,
              mb: 2.5,
            }}
          >
            <InfoTile
              icon={AgricultureOutlined}
              label="Teren"
              value={operation.field_name}
              onClick={() =>
                canReadFields ? navigate(`/fields/${operation.field_id}`) : setFieldMapOpen(true)
              }
            />
            {operation.crop_name && (
              <InfoTile
                icon={GrassOutlined}
                label="Cultură"
                value={
                  operation.season_name
                    ? `${operation.crop_name} · ${operation.season_name}`
                    : operation.crop_name
                }
                onClick={() => navigate('/crops')}
              />
            )}
            <InfoTile
              icon={BuildOutlined}
              label="Lucrare"
              value={operation.operation_type_name}
              onClick={() =>
                openResourceDialog({
                  label: 'Tip lucrare',
                  title: operation.operation_type_name,
                  details: [
                    { label: 'Cod', value: operation.operation_type },
                    {
                      label: 'Template',
                      value: operation.operation_template_name ?? 'Fără template',
                    },
                  ],
                })
              }
            />
            <InfoTile
              icon={EngineeringOutlined}
              label="Operator"
              value={operation.operator_name ?? 'Neatribuit'}
              onClick={
                operation.operator_id && operation.operator_name
                  ? () =>
                      openResourceDialog({
                        label: 'Operator',
                        title: operation.operator_name ?? 'Operator',
                        details: [
                          { label: 'Lucrare curentă', value: operation.operation_type_name },
                          { label: 'Status lucrare', value: operationStatusLabel(operation) },
                        ],
                      })
                  : undefined
              }
            />
            <InfoTile
              icon={PrecisionManufacturingOutlined}
              label="Mașină"
              value={operation.machine_name ?? 'Neatribuită'}
              issue={machineIssue}
              onClick={
                operation.machine_id && operation.machine_name
                  ? () =>
                      openResourceDialog({
                        label: 'Mașină',
                        title: operation.machine_name ?? 'Mașină',
                        details: [
                          ...(operation.machine_status
                            ? [
                                {
                                  label: 'Status',
                                  value: assetStatusLabel(operation.machine_status),
                                },
                              ]
                            : []),
                          {
                            label: 'Interval',
                            value: `${formatTime(operation.planned_start_at)} - ${formatTime(operation.planned_end_at)}`,
                          },
                          { label: 'Atașată lucrării', value: operation.operation_type_name },
                          ...(machineIssue
                            ? [
                                {
                                  label: 'Acțiune necesară',
                                  value: 'Schimbă mașina sau așteaptă revenirea în activ.',
                                },
                              ]
                            : []),
                        ],
                      })
                  : undefined
              }
            />
            <InfoTile
              icon={Inventory2Outlined}
              label="Echipament"
              value={operation.implement_name ?? 'Neatribuit'}
              issue={implementIssue}
              onClick={
                operation.implement_id && operation.implement_name
                  ? () =>
                      openResourceDialog({
                        label: 'Echipament',
                        title: operation.implement_name ?? 'Echipament',
                        details: [
                          ...(operation.implement_status
                            ? [
                                {
                                  label: 'Status',
                                  value: assetStatusLabel(operation.implement_status),
                                },
                              ]
                            : []),
                          {
                            label: 'Mașină asociată',
                            value: operation.machine_name ?? 'Neatribuită',
                          },
                          { label: 'Atașat lucrării', value: operation.operation_type_name },
                          ...(implementIssue
                            ? [
                                {
                                  label: 'Acțiune necesară',
                                  value: 'Schimbă echipamentul sau așteaptă revenirea în activ.',
                                },
                              ]
                            : []),
                        ],
                      })
                  : undefined
              }
            />
            <InfoTile
              icon={RouteOutlined}
              label="Suprafață"
              value={operation.area_planned_ha != null ? `${operation.area_planned_ha} ha` : '-'}
            />
          </Box>

          {operation.status === 'completed' && canWriteCrops && (
            <WorkHarvestCard operationId={operation.id} />
          )}

          {crews.length > 1 && (
            <Paper
              aria-label="Echipaje"
              sx={{
                p: 2.5,
                mb: 2.5,
                borderRadius: '24px',
                boxShadow: 'none',
                border: '1px solid rgba(24,63,45,0.08)',
              }}
            >
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
                <GroupsOutlined color="primary" />
                <Typography sx={{ fontWeight: 900, fontSize: '1.1rem' }}>
                  Echipaje ({crews.length})
                </Typography>
              </Stack>
              <Stack spacing={1}>
                {crews.map((crew) => (
                  <CrewRow key={crew.key} crew={crew} />
                ))}
              </Stack>
            </Paper>
          )}

          <Paper
            sx={{
              p: 2.5,
              borderRadius: '24px',
              boxShadow: 'none',
              border: '1px solid rgba(24,63,45,0.08)',
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
              <NotesOutlined color="primary" />
              <Typography sx={{ fontWeight: 900, fontSize: '1.1rem' }}>
                Instrucțiuni și note
              </Typography>
            </Stack>
            <Typography
              sx={{ color: operation.notes ? '#173327' : 'text.secondary', lineHeight: 1.8 }}
            >
              {operation.notes || 'Nu sunt note adăugate pentru această lucrare.'}
            </Typography>
          </Paper>
        </Box>

        <Box sx={{ flex: 0.8 }}>
          <Paper
            sx={{
              p: 2.5,
              borderRadius: '24px',
              boxShadow: 'none',
              border: '1px solid rgba(24,63,45,0.08)',
              mb: 2.5,
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
              <EventOutlined color="primary" />
              <Typography sx={{ fontWeight: 900, fontSize: '1.1rem' }}>
                Interval de lucru
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1.5}>
              <Box sx={{ flex: 1, p: 1.5, borderRadius: '16px', bgcolor: '#f1f8f3' }}>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>Start</Typography>
                <Typography sx={{ fontWeight: 900, fontSize: '1.25rem' }}>
                  {formatTime(operation.planned_start_at)}
                </Typography>
              </Box>
              <Box sx={{ flex: 1, p: 1.5, borderRadius: '16px', bgcolor: '#fff4de' }}>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                  Sfârșit
                </Typography>
                <Typography sx={{ fontWeight: 900, fontSize: '1.25rem' }}>
                  {formatTime(operation.planned_end_at)}
                </Typography>
              </Box>
            </Stack>
          </Paper>

          {(operation.status === 'completed' || operation.actual_start_at) && (
            <Paper sx={{ p: 2.5, borderRadius: '24px', mb: 2.5 }}>
              <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', mb: 1.5 }}>
                Date reale
              </Typography>
              <Stack spacing={1}>
                {[
                  {
                    label: 'Pornită la',
                    value: formatDateTime(operation.actual_start_at, 'Neplanificat'),
                  },
                  {
                    label: 'Finalizată la',
                    value: formatDateTime(operation.actual_end_at, 'Neplanificat'),
                  },
                  {
                    label: 'Durată reală',
                    value: formatMinutes(operation.actual_duration_minutes),
                  },
                  { label: 'Ore lucrate', value: formatHours(operation.worked_hours) },
                  {
                    label: 'Suprafață realizată',
                    value: formatMetric(operation.area_completed_ha, 'ha', 2),
                  },
                  // combustibilul vine din alimentări, împărțite pe orele lucrate (T62)
                  { label: 'Combustibil', value: fuelUsedLabel(operation) },
                  ...(fuelPerHa != null ? [{ label: 'Consum', value: fuelPerHa }] : []),
                  // orele utilajului sunt orele lucrate (T61); cele tastate rămân doar la lucrările vechi
                  ...(operation.machine_hours != null
                    ? [
                        {
                          label: 'Ore de mașină',
                          value: formatMetric(operation.machine_hours, 'h', 2),
                        },
                      ]
                    : []),
                ].map((item) => (
                  <Stack key={item.label} direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
                      {item.label}
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: '0.9rem' }}>
                      {item.value}
                    </Typography>
                  </Stack>
                ))}
                {operation.completion_notes && (
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem', mt: 1 }}>
                    {operation.completion_notes}
                  </Typography>
                )}
              </Stack>
            </Paper>
          )}

          <WorkSessionsCard
            operationId={operation.id}
            canReview={canWrite}
            canAddDay={
              canWrite && (operation.status === 'planned' || operation.status === 'in_progress')
            }
          />

          {supportOnly && myCrew && (operationPlanned || operationStarted) && (
            <Paper
              role="note"
              sx={{
                p: 2.5,
                mb: 2.5,
                borderRadius: '24px',
                boxShadow: 'none',
                border: '1px solid #bae6fd',
                bgcolor: '#f0f9ff',
              }}
            >
              <Typography sx={{ fontWeight: 900 }}>
                Ești în echipajul de {CREW_ROLE_LABELS[myCrew.role].toLowerCase()}
                {myCrew.machineName ? `, cu ${myCrew.machineName}` : ''}.
              </Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem', mt: 0.5 }}>
                Lucrarea o pornește și o finalizează{' '}
                {operation.operator_name ?? 'echipajul principal'} sau managerul.
              </Typography>
            </Paper>
          )}

          {showActions && (
            <Paper
              sx={{
                p: 2.5,
                borderRadius: '24px',
                boxShadow: 'none',
                border: '1px solid rgba(24,63,45,0.08)',
              }}
            >
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
                <CheckCircleOutlineOutlined color="primary" />
                <Typography sx={{ fontWeight: 900, fontSize: '1.1rem' }}>
                  {workingNow
                    ? `Lucrezi de la ${formatTime(operation.open_session_started_at)}`
                    : pausedForToday
                      ? `Oprită pentru azi · gata ${progress}%`
                      : 'Pornire lucrare'}
                </Typography>
              </Stack>
              {multiDay && (operationPlanned || operationStarted) && (
                <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem', mb: 1.5 }}>
                  Lucrare pe mai multe zile
                  {operation.planned_work_days ? ` (${operation.planned_work_days} zile)` : ''}:
                  seara apeși „Opresc pentru azi” și alegi cât e gata; a doua zi, „Încep lucrul”.
                </Typography>
              )}
              {(operationPlanned || pausedForToday) && startBlocked && (
                <Box
                  sx={{
                    display: 'flex',
                    gap: 1,
                    p: 1.5,
                    mb: 1.5,
                    borderRadius: '16px',
                    bgcolor: '#fff7ed',
                    border: '1px solid #fed7aa',
                    color: '#7c2d12',
                  }}
                >
                  <WarningAmberOutlined sx={{ fontSize: 20, mt: 0.2, flexShrink: 0 }} />
                  <Box>
                    <Typography sx={{ fontWeight: 900, fontSize: '0.9rem' }}>
                      Lucrarea nu poate fi pornită.
                    </Typography>
                    {resourceIssues.map((issue) => (
                      <Typography key={issue.resource} sx={{ fontSize: '0.82rem' }}>
                        {issue.resource}: {issue.statusLabel}. Necesită modificări.
                      </Typography>
                    ))}
                    {busyConflicts.map((conflict) => (
                      <Typography key={conflict.operation_id} sx={{ fontSize: '0.82rem' }}>
                        Lucrarea #{conflict.operation_id} ({conflict.operation_type_name} –{' '}
                        {conflict.field_name}) e în lucru și folosește{' '}
                        {conflictSharedLabel(conflict)}. Oprește-o pentru azi sau finalizeaz-o
                        întâi.
                      </Typography>
                    ))}
                  </Box>
                </Box>
              )}
              {operationPlanned && canExecute && (
                <>
                  <WorkChecksAlert checks={startChecks} />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={startConfirmed}
                        onChange={(event) => setStartConfirmed(event.target.checked)}
                        disabled={startBlocked}
                        size="small"
                      />
                    }
                    label="Am verificat utilajul și terenul"
                  />
                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={<PlayArrowOutlined />}
                    disabled={!startConfirmed || startBlocked || startOperation.isPending}
                    onClick={startFieldOperation}
                    sx={{ mt: 1, borderRadius: '14px', py: 1.1, fontWeight: 900 }}
                  >
                    {startBlocked
                      ? 'Resurse indisponibile'
                      : startOperation.isPending
                        ? 'Se pornește...'
                        : 'Încep lucrul'}
                  </Button>
                </>
              )}
              {pausedForToday && (
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<PlayArrowOutlined />}
                  disabled={startBlocked || startOperation.isPending}
                  onClick={startFieldOperation}
                  sx={{ borderRadius: '14px', py: 1.1, fontWeight: 900 }}
                >
                  {startOperation.isPending ? 'Se pornește...' : 'Încep lucrul'}
                </Button>
              )}
              {workingNow && (
                <Stack
                  spacing={1.25}
                  direction={multiDay ? 'column' : 'column-reverse'}
                  sx={{ mb: 0 }}
                >
                  <Button
                    fullWidth
                    variant={multiDay ? 'contained' : 'outlined'}
                    startIcon={<PauseCircleOutlineOutlined />}
                    onClick={() => setStopOpen(true)}
                    sx={{ borderRadius: '14px', py: 1.1, fontWeight: 900 }}
                  >
                    Opresc pentru azi
                  </Button>
                  <Button
                    fullWidth
                    variant={multiDay ? 'outlined' : 'contained'}
                    startIcon={<TaskAltOutlined />}
                    onClick={() => setCompleteOpen(true)}
                    sx={{ borderRadius: '14px', py: 1.1, fontWeight: 900 }}
                  >
                    Am terminat
                  </Button>
                </Stack>
              )}
              {!workingNow && canExecute && (
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<TaskAltOutlined />}
                  onClick={() => setCompleteOpen(true)}
                  sx={{ mt: 1.5, borderRadius: '14px', py: 1.1, fontWeight: 900 }}
                >
                  {pausedForToday ? 'Am terminat' : 'Finalizează lucrarea'}
                </Button>
              )}
            </Paper>
          )}
        </Box>
      </Stack>

      <Dialog
        open={Boolean(selectedResource)}
        onClose={() => setSelectedResource(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle component="div" sx={{ pr: 6 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem', fontWeight: 700 }}>
            {selectedResource?.label}
          </Typography>
          <Typography sx={{ fontWeight: 900, fontSize: '1.35rem' }}>
            {selectedResource?.title}
          </Typography>
          <IconButton
            aria-label="Închide"
            onClick={() => setSelectedResource(null)}
            sx={{ position: 'absolute', right: 12, top: 12 }}
          >
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 0, pb: 3 }}>
          <Stack spacing={1.25}>
            {selectedResource?.details.map((detail) => (
              <Box
                key={detail.label}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 2,
                  p: 1.5,
                  borderRadius: '14px',
                  bgcolor: '#f5f8f5',
                }}
              >
                <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
                  {detail.label}
                </Typography>
                <Typography sx={{ fontWeight: 800, textAlign: 'right' }}>{detail.value}</Typography>
              </Box>
            ))}
          </Stack>
        </DialogContent>
      </Dialog>

      <CompleteOperationDialog
        open={completeOpen}
        operation={operation}
        onClose={() => setCompleteOpen(false)}
      />

      <StopForTodayDialog
        open={stopOpen}
        operation={operation}
        onClose={() => setStopOpen(false)}
      />

      <FieldMapModal
        open={fieldMapOpen}
        fields={operationMapFields}
        title={`${operation.field_name} pe hartă`}
        description={
          operationMapFields.length > 0
            ? 'Conturul terenului asociat acestei lucrări este afișat pe hartă.'
            : 'Nu am găsit conturul terenului pentru această lucrare.'
        }
        onClose={() => setFieldMapOpen(false)}
      />
    </Box>
  )
}
