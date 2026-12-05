import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/ro'
import { Box, Chip, Stack } from '@mui/material'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { useSeasons } from '../../hooks/useCrops'
import { useHasPermission } from '../../hooks/usePermissions'
import {
  PERIOD_PRESET_LABELS,
  currentSeason,
  presetPeriod,
  type Period,
  type PeriodPresetKey,
} from '../../utils/periods'

type PeriodFilterProps = {
  value: Period
  onChange: (period: Period) => void
  presets: PeriodPresetKey[]
}

/** Scurtăturile de perioadă și datele „De la” / „Până la” (incluse). */
export default function PeriodFilter({ value, onChange, presets }: PeriodFilterProps) {
  const canReadSeasons = useHasPermission('crops:read')
  const { data: seasons } = useSeasons()
  const season = canReadSeasons ? currentSeason(seasons) : null

  const handleDate = (key: keyof Period) => (date: Dayjs | null) => {
    if (date === null) onChange({ ...value, [key]: '' })
    else if (date.isValid()) onChange({ ...value, [key]: date.format('YYYY-MM-DD') })
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ro">
      <Stack spacing={1.5}>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: 'wrap' }}
          aria-label="Perioadă"
        >
          {presets.map((key) => {
            const range = presetPeriod(key, new Date(), season)
            if (!range) return null
            const active = range.from === value.from && range.to === value.to
            return (
              <Chip
                key={key}
                size="small"
                label={
                  key === 'season' && season ? `Sezonul ${season.name}` : PERIOD_PRESET_LABELS[key]
                }
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => onChange(range)}
              />
            )
          })}
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          <DatePicker
            label="De la"
            value={value.from ? dayjs(value.from) : null}
            onChange={handleDate('from')}
            maxDate={value.to ? dayjs(value.to) : undefined}
            format="DD.MM.YYYY"
            slotProps={{
              textField: { size: 'small', fullWidth: true },
              field: { clearable: true },
            }}
          />
          <DatePicker
            label="Până la"
            value={value.to ? dayjs(value.to) : null}
            onChange={handleDate('to')}
            minDate={value.from ? dayjs(value.from) : undefined}
            format="DD.MM.YYYY"
            slotProps={{
              textField: { size: 'small', fullWidth: true },
              field: { clearable: true },
            }}
          />
        </Box>
      </Stack>
    </LocalizationProvider>
  )
}
