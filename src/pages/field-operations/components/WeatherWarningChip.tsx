import { ThunderstormOutlined } from '@mui/icons-material'
import { Box, Chip, Tooltip, Typography } from '@mui/material'
import type { FieldOperationWeatherWarning } from '../../../api/weather.api'
import { forecastDayLabel, weatherIconSymbols } from '../../../utils/weather'

type Props = {
  warning?: FieldOperationWeatherWarning
}

/** Chip de avertisment când prognoza depășește pragurile template-ului în zilele planificate (T80). */
export default function WeatherWarningChip({ warning }: Props) {
  if (!warning || warning.days.length === 0) return null
  return (
    <Tooltip
      title={
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '0.8rem', mb: 0.5 }}>
            Vreme nepotrivită în zilele planificate:
          </Typography>
          {warning.days.map((day) => (
            <Typography key={day.date} sx={{ fontSize: '0.78rem' }}>
              {weatherIconSymbols[day.icon] ?? ''}{' '}
              <span style={{ textTransform: 'capitalize' }}>{forecastDayLabel(day.date)}</span>:{' '}
              {day.reasons.join(', ')}
            </Typography>
          ))}
        </Box>
      }
    >
      <Chip
        icon={<ThunderstormOutlined />}
        label={
          warning.days.length === 1 ? 'Vreme nepotrivită' : `Vreme: ${warning.days.length} zile`
        }
        size="small"
        color="error"
        variant="outlined"
        sx={{ fontWeight: 700 }}
      />
    </Tooltip>
  )
}
