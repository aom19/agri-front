import { useMemo } from 'react'
import { Alert, Stack, Typography } from '@mui/material'
import type { WeatherLimits } from '../../../api/weather.api'
import ForecastDays from '../../../components/ForecastDays'
import { useWeatherForecast } from '../../../hooks/useWeather'
import {
  forecastDayLabel,
  hasWeatherLimits,
  limitReasons,
  plannedDates,
} from '../../../utils/weather'

type Props = {
  start: string
  end?: string
  limits?: WeatherLimits
  templateName?: string
}

/**
 * Prognoza pentru zilele planificate ale lucrării, cu zilele care depășesc pragurile template-ului
 * marcate (T80). Doar un avertisment: salvarea nu e blocată.
 */
export default function PlannedWeather({ start, end, limits, templateName }: Props) {
  const dates = useMemo(() => plannedDates(start, end), [start, end])
  const { data: forecast } = useWeatherForecast(dates.length > 0)

  const days = useMemo(() => {
    const wanted = new Set(dates)
    return (forecast?.days ?? []).filter((day) => wanted.has(day.date))
  }, [forecast, dates])
  const badDays = useMemo(
    () => days.filter((day) => limitReasons(limits, day).length > 0),
    [days, limits]
  )

  if (!forecast || days.length === 0) return null
  const lastForecast = forecast.days[forecast.days.length - 1]?.date
  const beyond = dates.filter((date) => lastForecast && date > lastForecast).length

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
        Prognoza pentru zilele planificate
      </Typography>
      <ForecastDays days={days} limits={limits} dense />
      {beyond > 0 && (
        <Typography variant="caption" color="text.secondary">
          Prognoza acoperă doar următoarele {forecast.days.length} zile; {beyond}{' '}
          {beyond === 1 ? 'zi din plan nu are încă prognoză' : 'zile din plan nu au încă prognoză'}.
        </Typography>
      )}
      {badDays.length > 0 ? (
        <Alert severity="warning">
          <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
            {badDays.length === 1 ? 'O zi' : `${badDays.length} zile`} din plan{' '}
            {badDays.length === 1 ? 'are' : 'au'} vreme nepotrivită
            {templateName ? ` pentru „${templateName}”` : ''}:
          </Typography>
          {badDays.map((day) => (
            <Typography key={day.date} sx={{ fontSize: '0.82rem' }}>
              <span style={{ textTransform: 'capitalize' }}>{forecastDayLabel(day.date)}</span>:{' '}
              {limitReasons(limits, day).join(', ')}
            </Typography>
          ))}
          <Typography sx={{ fontSize: '0.78rem', mt: 0.5 }}>
            Poți salva oricum sau poți muta lucrarea într-o zi potrivită.
          </Typography>
        </Alert>
      ) : (
        !hasWeatherLimits(limits) && (
          <Typography variant="caption" color="text.secondary">
            {templateName
              ? 'Template-ul nu are praguri de vreme; le poți adăuga din Template-uri.'
              : 'Fără template nu se verifică pragurile de vreme.'}
          </Typography>
        )
      )}
    </Stack>
  )
}
