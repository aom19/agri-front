import { AddOutlined, DeleteOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Implement } from '../../../api/implement.api'
import type { Machine } from '../../../api/machine.api'
import type { Operator } from '../../../api/operator.api'
import { SUPPORT_CREW_ROLES, type SupportCrewRole } from '../../../api/fieldOperation.api'
import { CREW_ROLE_HINTS, CREW_ROLE_LABELS } from '../crews'
import { newSupportCrew, type SupportCrewFormState } from '../formState'

type Props = {
  crews: SupportCrewFormState[]
  machines: Machine[]
  implementItems: Implement[]
  operators: Operator[]
  /** Problemele pe cheia echipajului (gol, resursă aleasă de două ori). */
  problems: Record<string, string>
  readOnly?: boolean
  onChange: (next: SupportCrewFormState[]) => void
}

/**
 * Echipajele de sprijin ale lucrării: la recoltare, tractoarele cu remorcă ce duc boabele; la
 * semănat, cine aduce sămânța. Lucrarea rămâne una singură, cu un singur status.
 */
export default function SupportCrewsEditor({
  crews,
  machines,
  implementItems,
  operators,
  problems,
  readOnly = false,
  onChange,
}: Props) {
  const update = (key: string, patch: Partial<SupportCrewFormState>) =>
    onChange(crews.map((crew) => (crew.key === key ? { ...crew, ...patch } : crew)))

  if (readOnly && crews.length === 0) return null

  return (
    <Stack spacing={1.25} component="section" aria-label="Echipaje de sprijin">
      <Box>
        <Typography sx={{ fontWeight: 800, fontSize: '0.95rem' }}>Echipaje de sprijin</Typography>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
          Utilaje și oameni care ajută echipajul principal în aceeași lucrare, de exemplu
          tractoarele cu remorcă de lângă combină. Toți operatorii văd lucrarea în lista lor; doar
          echipajul principal o pornește și o finalizează.
        </Typography>
      </Box>

      {crews.map((crew, index) => {
        const problem = problems[crew.key]
        return (
          <Paper
            key={crew.key}
            variant="outlined"
            aria-label={`Echipajul de sprijin ${index + 1}`}
            sx={{
              p: 1.5,
              borderRadius: '14px',
              borderColor: problem ? 'error.main' : undefined,
            }}
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                alignItems: 'start',
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: '1fr 1fr',
                  lg: '170px 1fr 1fr 1fr auto',
                },
              }}
            >
              <TextField
                select
                size="small"
                label="Rol"
                value={crew.role}
                onChange={(e) => update(crew.key, { role: e.target.value as SupportCrewRole })}
                helperText={CREW_ROLE_HINTS[crew.role]}
                disabled={readOnly}
              >
                {SUPPORT_CREW_ROLES.map((role) => (
                  <MenuItem key={role} value={role}>
                    {CREW_ROLE_LABELS[role]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="Utilaj"
                value={crew.machine_id}
                onChange={(e) => update(crew.key, { machine_id: e.target.value })}
                disabled={readOnly}
              >
                <MenuItem value="">
                  <em>Fără utilaj</em>
                </MenuItem>
                {machines.map((m) => (
                  <MenuItem key={m.id} value={String(m.id)}>
                    {m.name} • {m.type}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="Echipament"
                value={crew.implement_id}
                onChange={(e) => update(crew.key, { implement_id: e.target.value })}
                disabled={readOnly}
              >
                <MenuItem value="">
                  <em>Fără echipament</em>
                </MenuItem>
                {implementItems.map((i) => (
                  <MenuItem key={i.id} value={String(i.id)}>
                    {i.name} • {i.type}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="Operator"
                value={crew.operator_id}
                onChange={(e) => update(crew.key, { operator_id: e.target.value })}
                disabled={readOnly}
              >
                <MenuItem value="">
                  <em>Neatribuit</em>
                </MenuItem>
                {operators.map((o) => (
                  <MenuItem key={o.id} value={String(o.id)}>
                    {o.name}
                  </MenuItem>
                ))}
              </TextField>
              {!readOnly && (
                <Tooltip title="Scoate echipajul">
                  <IconButton
                    aria-label={`Scoate echipajul de sprijin ${index + 1}`}
                    onClick={() => onChange(crews.filter((c) => c.key !== crew.key))}
                    sx={{ justifySelf: { xs: 'end', lg: 'auto' } }}
                  >
                    <DeleteOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
            {problem && (
              <Typography role="alert" sx={{ color: 'error.main', fontSize: '0.8rem', mt: 1 }}>
                {problem}
              </Typography>
            )}
          </Paper>
        )
      })}

      {!readOnly && (
        <Button
          startIcon={<AddOutlined />}
          onClick={() => onChange([...crews, newSupportCrew()])}
          sx={{ alignSelf: 'flex-start' }}
        >
          Adaugă echipaj de sprijin
        </Button>
      )}
    </Stack>
  )
}
