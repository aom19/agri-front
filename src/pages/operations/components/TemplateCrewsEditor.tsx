import { AddOutlined, DeleteOutlined } from '@mui/icons-material'
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import type { TemplateCrew } from '../../../api/operation.api'
import { SUPPORT_CREW_ROLES, type SupportCrewRole } from '../../../api/fieldOperation.api'
import { CREW_ROLE_HINTS, CREW_ROLE_LABELS } from '../../field-operations/crews'
import { machineTypeOptions } from '../../../schemas/machine.schema'
import { implementTypeOptions } from '../../../schemas/implement.schema'

type Props = {
  crews: TemplateCrew[]
  disabled?: boolean
  onChange: (next: TemplateCrew[]) => void
}

const COUNTS = Array.from({ length: 11 }, (_, i) => i)

function TypePicker({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ label: string; value: string }>
  value: string[]
  disabled?: boolean
  onChange: (next: string[]) => void
}) {
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v
  return (
    <Autocomplete
      multiple
      size="small"
      value={value}
      onChange={(_, next) => onChange(next)}
      options={options.map((o) => o.value)}
      getOptionLabel={labelOf}
      disabled={disabled}
      renderValue={(selected, getItemProps) =>
        selected.map((option, index) => (
          <Chip size="small" label={labelOf(option)} {...getItemProps({ index })} key={option} />
        ))
      }
      renderInput={(params) => (
        <TextField {...params} label={label} placeholder={value.length ? '' : 'Orice'} />
      )}
    />
  )
}

/**
 * Echipajele de sprijin propuse de template (T56): la recoltare, 1–2 tractoare cu remorcă lângă
 * combină. La crearea lucrării, formularul vine cu atâtea rânduri câte cere minimul.
 */
export default function TemplateCrewsEditor({ crews, disabled = false, onChange }: Props) {
  const update = (index: number, patch: Partial<TemplateCrew>) =>
    onChange(crews.map((crew, i) => (i === index ? { ...crew, ...patch } : crew)))

  return (
    <Stack spacing={1.25} component="section" aria-label="Echipaje de sprijin propuse">
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Echipaje de sprijin
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Utilajele care ajută echipajul principal, de exemplu transportul de lângă combină.
          Lucrarea nouă vine cu atâtea rânduri câte cere minimul; restul, până la maxim, se adaugă
          la nevoie.
        </Typography>
      </Box>

      {crews.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          Niciun echipaj de sprijin propus.
        </Typography>
      )}

      {crews.map((crew, index) => (
        <Paper
          key={index}
          variant="outlined"
          aria-label={`Echipajul propus ${index + 1}`}
          sx={{ p: 1.5, borderRadius: '12px' }}
        >
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              alignItems: 'start',
              gridTemplateColumns: { xs: '1fr', md: '160px 1fr 1fr 90px 90px auto' },
            }}
          >
            <TextField
              select
              size="small"
              label="Rol"
              value={crew.role}
              onChange={(e) => update(index, { role: e.target.value as SupportCrewRole })}
              helperText={CREW_ROLE_HINTS[crew.role]}
              disabled={disabled}
            >
              {SUPPORT_CREW_ROLES.map((role) => (
                <MenuItem key={role} value={role}>
                  {CREW_ROLE_LABELS[role]}
                </MenuItem>
              ))}
            </TextField>
            <TypePicker
              label="Tipuri de utilaje"
              options={machineTypeOptions}
              value={crew.machine_types}
              disabled={disabled}
              onChange={(machine_types) => update(index, { machine_types })}
            />
            <TypePicker
              label="Tipuri de echipament"
              options={implementTypeOptions}
              value={crew.implement_types}
              disabled={disabled}
              onChange={(implement_types) => update(index, { implement_types })}
            />
            <TextField
              select
              size="small"
              label="Minim"
              value={crew.min_count}
              onChange={(e) => {
                const min = Number(e.target.value)
                update(index, { min_count: min, max_count: Math.max(crew.max_count, min, 1) })
              }}
              disabled={disabled}
            >
              {COUNTS.map((n) => (
                <MenuItem key={n} value={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Maxim"
              value={crew.max_count}
              onChange={(e) => {
                const max = Number(e.target.value)
                update(index, { max_count: max, min_count: Math.min(crew.min_count, max) })
              }}
              disabled={disabled}
            >
              {COUNTS.slice(1).map((n) => (
                <MenuItem key={n} value={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            {!disabled && (
              <Tooltip title="Scoate echipajul">
                <IconButton
                  aria-label={`Scoate echipajul propus ${index + 1}`}
                  onClick={() => onChange(crews.filter((_, i) => i !== index))}
                >
                  <DeleteOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Paper>
      ))}

      {!disabled && (
        <Button
          size="small"
          startIcon={<AddOutlined />}
          sx={{ alignSelf: 'flex-start' }}
          onClick={() =>
            onChange([
              ...crews,
              {
                role: 'transport',
                machine_types: [],
                implement_types: [],
                min_count: 1,
                max_count: 1,
              },
            ])
          }
        >
          Adaugă echipaj de sprijin
        </Button>
      )}
    </Stack>
  )
}
