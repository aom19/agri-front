import { EventBusyOutlined, ThunderstormOutlined } from '@mui/icons-material'
import { Box, Stack, Tooltip, Typography } from '@mui/material'
import type { FieldOperation } from '../../../api/fieldOperation.api'
import { describeConflict } from '../../field-operations/conflict.helpers'
import { CREW_ROLE_LABELS } from '../../field-operations/crews'
import { dayTimes, type CalendarRole } from '../calendar.helpers'

type Props = {
  operation: FieldOperation
  role: CalendarRole
  date: string
  /** Motivele pentru care vremea zilei nu e potrivită (T80); gol = potrivită sau neverificată. */
  weatherReasons: string[]
  onOpen: (anchor: HTMLElement, operation: FieldOperation, date: string) => void
}

const STATUS_COLORS: Record<string, string> = {
  planned: '#2563eb',
  in_progress: '#d97706',
}

/** O lucrare într-o zi a calendarului; cele planificate se pot trage pe altă zi. */
export default function CalendarCard({ operation, role, date, weatherReasons, onOpen }: Props) {
  const movable = operation.status === 'planned'
  const conflicts = operation.conflicts ?? []
  const details = [
    operation.operation_template_name ?? operation.operation_type_name,
    operation.crop_name ? `cultura ${operation.crop_name}` : null,
    [operation.machine_name, operation.implement_name, operation.operator_name]
      .filter(Boolean)
      .join(' · '),
    ...conflicts.map((conflict) => `Suprapunere: ${describeConflict(conflict)}`),
    ...weatherReasons.map((reason) => `Vreme: ${reason}`),
    movable ? 'Trage pe altă zi sau apasă pentru mutare.' : 'În lucru: nu se mai mută.',
  ].filter(Boolean)

  return (
    <Tooltip title={details.join(' — ')} placement="top" enterDelay={400}>
      <Box
        component="button"
        type="button"
        draggable={movable}
        onDragStart={(event: React.DragEvent) => {
          event.dataTransfer.setData('text/plain', JSON.stringify({ id: operation.id, date }))
          event.dataTransfer.effectAllowed = 'move'
        }}
        onClick={(event: React.MouseEvent<HTMLElement>) =>
          onOpen(event.currentTarget, operation, date)
        }
        aria-label={`${operation.operation_type_name}, ${operation.field_name}, ${dayTimes(operation, date)}`}
        sx={{
          all: 'unset',
          boxSizing: 'border-box',
          display: 'block',
          width: '100%',
          cursor: movable ? 'grab' : 'pointer',
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: conflicts.length > 0 ? 'warning.main' : 'divider',
          borderLeft: `4px solid ${STATUS_COLORS[operation.status] ?? '#94a3b8'}`,
          borderRadius: 1,
          px: 0.75,
          py: 0.5,
          '&:hover': { boxShadow: 2 },
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Typography noWrap sx={{ fontSize: '0.78rem', fontWeight: 700, flex: 1, minWidth: 0 }}>
            {operation.field_name}
          </Typography>
          {conflicts.length > 0 && (
            <EventBusyOutlined
              sx={{ fontSize: 15, color: 'warning.main' }}
              aria-label="Suprapunere"
            />
          )}
          {weatherReasons.length > 0 && (
            <ThunderstormOutlined
              sx={{ fontSize: 15, color: 'error.main' }}
              aria-label="Vreme nepotrivită"
            />
          )}
        </Stack>
        <Typography noWrap sx={{ fontSize: '0.72rem' }}>
          {operation.operation_type_name}
          {role !== 'main' ? ` · ${CREW_ROLE_LABELS[role].toLowerCase()}` : ''}
        </Typography>
        <Typography noWrap sx={{ fontSize: '0.68rem', color: 'text.secondary' }}>
          {dayTimes(operation, date)}
          {operation.status === 'in_progress' ? ' · în lucru' : ''}
        </Typography>
      </Box>
    </Tooltip>
  )
}
