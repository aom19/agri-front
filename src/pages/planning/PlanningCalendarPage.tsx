import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AddOutlined,
  CalendarMonthOutlined,
  ChevronLeftOutlined,
  ChevronRightOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import dayjs from 'dayjs'
import 'dayjs/locale/ro'
import type { FieldOperation } from '../../api/fieldOperation.api'
import { useFieldOperations, useRescheduleFieldOperation } from '../../hooks/useFieldOperations'
import { useOperators } from '../../hooks/useOperators'
import { useMachines } from '../../hooks/useMachines'
import { useWeatherForecast, useWeatherWarnings } from '../../hooks/useWeather'
import { useFarmSettings } from '../../hooks/useFarmSettings'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { machineTypeOptions } from '../../schemas/machine.schema'
import CalendarGrid from './components/CalendarGrid'
import {
  buildRows,
  daysBetween,
  defaultWindow,
  mondayOf,
  shiftSchedule,
  weekDates,
  type CalendarMode,
  type CalendarRow,
} from './calendar.helpers'

type OpenCard = { anchor: HTMLElement; operation: FieldOperation; date: string }

const dayName = (date: string) => dayjs(date).locale('ro').format('dddd D MMMM')

/**
 * Calendarul de planificare (T78): săptămâna pe operatori sau utilaje, cu suprapunerile,
 * prognoza pe zile și vremea nepotrivită marcate; lucrările planificate se mută între zile.
 */
export default function PlanningCalendarPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const show = useNotificationStore((s) => s.show)
  const [openCard, setOpenCard] = useState<OpenCard | null>(null)

  const today = dayjs().format('YYYY-MM-DD')
  const weekParam = searchParams.get('week')
  const monday = mondayOf(weekParam && dayjs(weekParam).isValid() ? dayjs(weekParam) : dayjs())
  const mode: CalendarMode = searchParams.get('view') === 'machines' ? 'machines' : 'operators'
  const dates = weekDates(monday)

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }
  const goToWeek = (target: dayjs.Dayjs) => {
    const week = mondayOf(target).format('YYYY-MM-DD')
    setParam('week', week === mondayOf(dayjs()).format('YYYY-MM-DD') ? null : week)
  }

  const { data: operations, isPending } = useFieldOperations({
    status: 'planned,in_progress',
    active_from: monday.toISOString(),
    active_to: monday.add(7, 'day').toISOString(),
    sort: 'planned_asc',
  })
  const { data: operators } = useOperators()
  const { data: machines } = useMachines()
  const { data: forecast } = useWeatherForecast()
  const { data: warnings } = useWeatherWarnings()
  const { data: settings } = useFarmSettings()
  const reschedule = useRescheduleFieldOperation()

  const rows = useMemo(() => {
    const resources =
      mode === 'operators'
        ? (operators ?? []).map((o) => ({ id: o.id, label: o.name, active: o.status === 'active' }))
        : (machines ?? []).map((m) => ({
            id: m.id,
            label: m.name,
            detail:
              [m.code, machineTypeOptions.find((t) => t.value === m.type)?.label]
                .filter(Boolean)
                .join(' · ') || undefined,
            active: m.status === 'active',
          }))
    return buildRows(mode, operations ?? [], resources)
  }, [mode, operations, operators, machines])

  const forecastByDate = useMemo(
    () => new Map((forecast?.days ?? []).map((day) => [day.date, day])),
    [forecast]
  )
  const warningReasons = useMemo(() => {
    const byKey = new Map<string, string[]>()
    for (const warning of warnings ?? [])
      for (const day of warning.days)
        byKey.set(`${warning.field_operation_id}|${day.date}`, day.reasons)
    return byKey
  }, [warnings])
  const weatherReasons = (operationId: number, date: string) =>
    warningReasons.get(`${operationId}|${date}`) ?? []

  // calcul mic, fără memo: îl optimizează compilatorul React
  const weekSet = new Set(dates)
  const weekOperations = operations ?? []
  const summary = {
    total: weekOperations.length,
    conflicts: weekOperations.filter((op) => (op.conflicts?.length ?? 0) > 0).length,
    weather: (warnings ?? []).filter(
      (w) =>
        weekOperations.some((op) => op.id === w.field_operation_id) &&
        w.days.some((d) => weekSet.has(d.date))
    ).length,
  }

  const move = async (operation: FieldOperation, fromDate: string, toDate: string) => {
    if (operation.status !== 'planned') {
      show('O lucrare în lucru nu se mai mută.', 'warning')
      return
    }
    try {
      await reschedule.mutateAsync({
        id: operation.id,
        payload: shiftSchedule(operation, daysBetween(fromDate, toDate)),
      })
      show(
        `${operation.operation_type_name} pe ${operation.field_name} a fost mutată: ${dayName(toDate)}.`,
        'success'
      )
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut muta lucrarea.'), 'error')
    }
  }

  const moveById = (operationId: number, fromDate: string, toDate: string) => {
    const operation = operations?.find((op) => op.id === operationId)
    if (operation) void move(operation, fromDate, toDate)
  }

  const addOperation = (row: CalendarRow | null, date: string) => {
    const window = defaultWindow(date, settings?.work_day_start, settings?.work_hours_per_day)
    const params = new URLSearchParams({ start: window.start, end: window.end })
    if (row?.resourceId != null)
      params.set(mode === 'operators' ? 'operator_id' : 'machine_id', String(row.resourceId))
    params.set('return', `/planning${searchParams.toString() ? `?${searchParams}` : ''}`)
    navigate(`/field-operations/new?${params}`)
  }

  const weekLabel = `${monday.locale('ro').format('D MMM')} – ${monday.add(6, 'day').locale('ro').format('D MMM YYYY')}`

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, width: '100%' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        sx={{ alignItems: { xs: 'stretch', md: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
            <CalendarMonthOutlined sx={{ color: '#1a5c38' }} />
            <Typography sx={{ fontSize: '1.45rem', fontWeight: 700, color: '#0d1f17' }}>
              Calendar de planificare
            </Typography>
          </Stack>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
            {summary.total} {summary.total === 1 ? 'lucrare' : 'lucrări'} în săptămână
            {summary.conflicts > 0 ? ` · ${summary.conflicts} cu suprapuneri` : ''}
            {summary.weather > 0 ? ` · ${summary.weather} cu vreme nepotrivită` : ''}. Trage o
            lucrare planificată pe altă zi sau apasă pe ea.
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
        >
          <ToggleButtonGroup
            size="small"
            exclusive
            value={mode}
            onChange={(_, value: CalendarMode | null) =>
              value && setParam('view', value === 'machines' ? 'machines' : null)
            }
            aria-label="Rânduri"
          >
            <ToggleButton value="operators">Operatori</ToggleButton>
            <ToggleButton value="machines">Utilaje</ToggleButton>
          </ToggleButtonGroup>
          <Tooltip title="Săptămâna anterioară">
            <IconButton
              onClick={() => goToWeek(monday.subtract(7, 'day'))}
              aria-label="Săptămâna anterioară"
            >
              <ChevronLeftOutlined />
            </IconButton>
          </Tooltip>
          <Typography sx={{ fontWeight: 700, minWidth: 150, textAlign: 'center' }}>
            {weekLabel}
          </Typography>
          <Tooltip title="Săptămâna următoare">
            <IconButton
              onClick={() => goToWeek(monday.add(7, 'day'))}
              aria-label="Săptămâna următoare"
            >
              <ChevronRightOutlined />
            </IconButton>
          </Tooltip>
          <Button size="small" onClick={() => goToWeek(dayjs())} disabled={!weekParam}>
            Azi
          </Button>
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => addOperation(null, dates.find((d) => d >= today) ?? dates[0])}
          >
            Lucrare nouă
          </Button>
        </Stack>
      </Stack>

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        {isPending ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={28} aria-label="Se încarcă calendarul" />
          </Box>
        ) : (
          <CalendarGrid
            dates={dates}
            rows={rows}
            today={today}
            forecast={forecastByDate}
            weatherReasons={weatherReasons}
            onOpen={(anchor, operation, date) => setOpenCard({ anchor, operation, date })}
            onMove={moveById}
            onAdd={addOperation}
          />
        )}
      </Paper>

      <Menu anchorEl={openCard?.anchor} open={!!openCard} onClose={() => setOpenCard(null)}>
        {openCard && [
          <MenuItem
            key="open"
            onClick={() => navigate(`/field-operations/${openCard.operation.id}`)}
          >
            Deschide lucrarea
          </MenuItem>,
          openCard.operation.status === 'planned' && (
            <MenuItem
              key="edit"
              onClick={() => navigate(`/field-operations/${openCard.operation.id}/edit`)}
            >
              Editează (echipaje, ore)
            </MenuItem>
          ),
          openCard.operation.status === 'planned' && (
            <MenuItem
              key="earlier"
              disabled={reschedule.isPending}
              onClick={() => {
                const { operation, date } = openCard
                setOpenCard(null)
                void move(operation, date, dayjs(date).subtract(1, 'day').format('YYYY-MM-DD'))
              }}
            >
              Mută cu o zi mai devreme
            </MenuItem>
          ),
          openCard.operation.status === 'planned' && (
            <MenuItem
              key="later"
              disabled={reschedule.isPending}
              onClick={() => {
                const { operation, date } = openCard
                setOpenCard(null)
                void move(operation, date, dayjs(date).add(1, 'day').format('YYYY-MM-DD'))
              }}
            >
              Mută cu o zi mai târziu
            </MenuItem>
          ),
        ]}
      </Menu>
    </Box>
  )
}
