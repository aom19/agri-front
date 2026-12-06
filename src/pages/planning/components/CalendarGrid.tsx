import { useState } from 'react'
import { AddOutlined } from '@mui/icons-material'
import { Box, IconButton, Tooltip, Typography } from '@mui/material'
import dayjs from 'dayjs'
import 'dayjs/locale/ro'
import type { FieldOperation } from '../../../api/fieldOperation.api'
import type { ForecastDay } from '../../../api/weather.api'
import { decimal, weatherIconSymbols } from '../../../utils/weather'
import CalendarCard from './CalendarCard'
import { operationDates, type CalendarRow } from '../calendar.helpers'

type Props = {
  dates: string[]
  rows: CalendarRow[]
  today: string
  forecast: Map<string, ForecastDay>
  /** Motivele de vreme nepotrivită pentru lucrare în ziua dată (T80). */
  weatherReasons: (operationId: number, date: string) => string[]
  onOpen: (anchor: HTMLElement, operation: FieldOperation, date: string) => void
  onMove: (operationId: number, fromDate: string, toDate: string) => void
  onAdd?: (row: CalendarRow, date: string) => void
}

const LABEL_WIDTH = 170

function DayHeader({ date, today, day }: { date: string; today: string; day?: ForecastDay }) {
  const isToday = date === today
  return (
    <Box
      sx={{
        p: 0.75,
        textAlign: 'center',
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: isToday ? 'rgba(26, 92, 56, 0.08)' : 'background.paper',
        position: 'sticky',
        top: 0,
        zIndex: 2,
      }}
    >
      <Typography
        sx={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'capitalize' }}
        color={isToday ? 'primary' : undefined}
      >
        {dayjs(date).locale('ro').format('dddd D MMM')}
      </Typography>
      {day ? (
        <Tooltip
          title={`${day.condition} · ploaie ${decimal(day.precipitation_mm)} mm · vânt până la ${decimal(day.wind_max_kmh)} km/h`}
        >
          <Typography sx={{ fontSize: '0.75rem' }}>
            {weatherIconSymbols[day.icon] ?? ''} {Math.round(day.temperature_max_c)}° /{' '}
            {Math.round(day.temperature_min_c)}°
            {day.precipitation_mm > 0 ? ` · ${decimal(day.precipitation_mm)} mm` : ''}
          </Typography>
        </Tooltip>
      ) : (
        <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>fără prognoză</Typography>
      )}
    </Box>
  )
}

/** Grila săptămânii: un rând pe operator sau utilaj, o coloană pe zi, cu prognoza în cap. */
export default function CalendarGrid({
  dates,
  rows,
  today,
  forecast,
  weatherReasons,
  onOpen,
  onMove,
  onAdd,
}: Props) {
  const [dropTarget, setDropTarget] = useState<string | null>(null)

  return (
    <Box sx={{ overflow: 'auto', maxHeight: { md: 'calc(100vh - 250px)' } }}>
      <Box
        role="grid"
        aria-label="Calendarul săptămânii"
        sx={{
          display: 'grid',
          gridTemplateColumns: `${LABEL_WIDTH}px repeat(${dates.length}, minmax(128px, 1fr))`,
          minWidth: LABEL_WIDTH + dates.length * 128,
        }}
      >
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            left: 0,
            zIndex: 3,
            bgcolor: 'background.paper',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        />
        {dates.map((date) => (
          <DayHeader key={date} date={date} today={today} day={forecast.get(date)} />
        ))}

        {rows.map((row) => (
          <Box key={row.key} role="row" sx={{ display: 'contents' }}>
            <Box
              role="rowheader"
              sx={{
                position: 'sticky',
                left: 0,
                zIndex: 1,
                bgcolor: 'background.paper',
                borderBottom: '1px solid',
                borderRight: '1px solid',
                borderColor: 'divider',
                p: 1,
              }}
            >
              <Typography noWrap sx={{ fontSize: '0.82rem', fontWeight: 700 }}>
                {row.label}
              </Typography>
              {row.detail && (
                <Typography noWrap sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                  {row.detail}
                </Typography>
              )}
            </Box>
            {dates.map((date) => {
              const cellKey = `${row.key}|${date}`
              const entries = row.entries.filter((entry) =>
                operationDates(entry.operation).includes(date)
              )
              return (
                <Box
                  key={cellKey}
                  role="gridcell"
                  aria-label={`${row.label}, ${dayjs(date).locale('ro').format('dddd D MMMM')}`}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setDropTarget(cellKey)
                  }}
                  onDragLeave={() =>
                    setDropTarget((current) => (current === cellKey ? null : current))
                  }
                  onDrop={(event) => {
                    event.preventDefault()
                    setDropTarget(null)
                    try {
                      const { id, date: from } = JSON.parse(
                        event.dataTransfer.getData('text/plain')
                      )
                      if (typeof id === 'number' && typeof from === 'string' && from !== date)
                        onMove(id, from, date)
                    } catch {
                      // altceva tras peste calendar
                    }
                  }}
                  sx={{
                    position: 'relative',
                    minHeight: 64,
                    p: 0.5,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.5,
                    borderBottom: '1px solid',
                    borderRight: '1px solid',
                    borderColor: 'divider',
                    bgcolor:
                      dropTarget === cellKey
                        ? 'rgba(37, 99, 235, 0.08)'
                        : date === today
                          ? 'rgba(26, 92, 56, 0.04)'
                          : 'transparent',
                    '&:hover .calendar-add': { opacity: 1 },
                  }}
                >
                  {entries.map((entry) => (
                    <CalendarCard
                      key={`${entry.operation.id}-${entry.role}`}
                      operation={entry.operation}
                      role={entry.role}
                      date={date}
                      weatherReasons={weatherReasons(entry.operation.id, date)}
                      onOpen={onOpen}
                    />
                  ))}
                  {onAdd && date >= today && (
                    <IconButton
                      className="calendar-add"
                      size="small"
                      onClick={() => onAdd(row, date)}
                      aria-label={`Lucrare nouă pentru ${row.label}, ${dayjs(date).locale('ro').format('D MMMM')}`}
                      sx={{
                        alignSelf: 'center',
                        opacity: entries.length === 0 ? 0.35 : 0,
                        '&:focus-visible': { opacity: 1 },
                        transition: 'opacity 120ms',
                      }}
                    >
                      <AddOutlined fontSize="small" />
                    </IconButton>
                  )}
                </Box>
              )
            })}
          </Box>
        ))}
      </Box>
    </Box>
  )
}
