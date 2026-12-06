import { InputAdornment, Stack, TextField, Typography } from '@mui/material'
import type { WeatherLimitsForm } from '../weatherLimits.helpers'

type Props = {
  value: WeatherLimitsForm
  error?: string
  disabled?: boolean
  onChange: (next: WeatherLimitsForm) => void
}

const FIELDS: { key: keyof WeatherLimitsForm; label: string; unit: string; helper: string }[] = [
  {
    key: 'max_precipitation_mm',
    label: 'Ploaie maximă',
    unit: 'mm/zi',
    helper: 'peste = zi nepotrivită',
  },
  { key: 'max_wind_kmh', label: 'Vânt maxim', unit: 'km/h', helper: 'rafalele zilei' },
  {
    key: 'min_temperature_c',
    label: 'Temperatură minimă de lucru',
    unit: '°C',
    helper: 'ziua trebuie să ajungă la ea',
  },
  { key: 'max_temperature_c', label: 'Temperatură maximă', unit: '°C', helper: 'maxima zilei' },
]

/** Pragurile de vreme ale template-ului (T80): lucrările planificate în zile care le depășesc primesc avertisment. */
export default function TemplateWeatherLimitsEditor({ value, error, disabled, onChange }: Props) {
  return (
    <Stack spacing={1.5}>
      <div>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Vreme potrivită pentru lucrare
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Lucrările planificate în zile cu prognoza peste aceste praguri primesc avertisment. Lasă
          gol ce nu contează.
        </Typography>
      </div>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        {FIELDS.map((field) => (
          <TextField
            key={field.key}
            fullWidth
            size="small"
            label={field.label}
            value={value[field.key]}
            disabled={disabled}
            onChange={(event) => onChange({ ...value, [field.key]: event.target.value })}
            helperText={field.helper}
            slotProps={{
              htmlInput: { inputMode: 'decimal' },
              input: {
                endAdornment: <InputAdornment position="end">{field.unit}</InputAdornment>,
              },
            }}
          />
        ))}
      </Stack>
      {error && (
        <Typography role="alert" variant="body2" color="error">
          {error}
        </Typography>
      )}
    </Stack>
  )
}
