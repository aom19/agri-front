import { Box, Stack, Tooltip, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import type { ForecastDay, WeatherLimits } from '../api/weather.api'
import { decimal, forecastDayLabel, limitReasons, weatherIconSymbols } from '../utils/weather'

type Props = {
  days: ForecastDay[]
  /** Pragurile template-ului: zilele care le depășesc sunt marcate (T80). */
  limits?: WeatherLimits
  dense?: boolean
  /** Zilele trec pe rândul următor în loc să se deruleze (pentru coloane înguste). */
  wrap?: boolean
}

/**
 * Zilele de prognoză pe un rând care se derulează orizontal (sau, cu `wrap`, trec pe rândul
 * următor); zilele nepotrivite au chenar roșu.
 */
export default function ForecastDays({ days, limits, dense = false, wrap = false }: Props) {
  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      sx={{ overflowX: wrap ? 'visible' : 'auto', flexWrap: wrap ? 'wrap' : 'nowrap', pb: 0.5 }}
      role="list"
      aria-label="Prognoza pe zile"
    >
      {days.map((day) => {
        const reasons = limitReasons(limits, day)
        const bad = reasons.length > 0
        const details = [
          day.condition,
          `${decimal(day.temperature_min_c)}…${decimal(day.temperature_max_c)} °C`,
          `ploaie ${decimal(day.precipitation_mm)} mm` +
            (day.precipitation_probability != null ? ` (${day.precipitation_probability}%)` : ''),
          `vânt până la ${decimal(day.wind_max_kmh)} km/h`,
          ...reasons,
        ]
        return (
          <Tooltip key={day.date} title={details.join(' · ')}>
            <Box
              role="listitem"
              aria-label={`${forecastDayLabel(day.date)}: ${details.join(', ')}`}
              sx={{
                minWidth: dense ? 64 : 76,
                flex: wrap ? '1 0 auto' : '0 0 auto',
                px: 1,
                py: dense ? 0.5 : 0.75,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: bad ? 'error.main' : 'divider',
                bgcolor: (theme) =>
                  bad ? alpha(theme.palette.error.main, 0.1) : theme.palette.background.paper,
                textAlign: 'center',
              }}
            >
              <Typography
                sx={{ fontSize: '0.72rem', fontWeight: 600, textTransform: 'capitalize' }}
              >
                {forecastDayLabel(day.date)}
              </Typography>
              <Typography sx={{ fontSize: dense ? '1rem' : '1.2rem', lineHeight: 1.3 }}>
                {weatherIconSymbols[day.icon] ?? '·'}
              </Typography>
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                {Math.round(day.temperature_max_c)}° / {Math.round(day.temperature_min_c)}°
              </Typography>
              <Typography sx={{ fontSize: '0.68rem' }}>
                {day.precipitation_mm > 0 ? `${decimal(day.precipitation_mm)} mm` : '—'} ·{' '}
                {Math.round(day.wind_max_kmh)} km/h
              </Typography>
            </Box>
          </Tooltip>
        )
      })}
    </Stack>
  )
}
