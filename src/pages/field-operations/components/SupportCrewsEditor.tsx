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
import { CREW_ROLE_HINTS, CREW_ROLE_LABELS, crewCountLabel, type TemplateCrewRule } from '../crews'
import { machineTypeOptions } from '../../../schemas/machine.schema'
import { implementTypeOptions } from '../../../schemas/implement.schema'
import { newSupportCrew, type SupportCrewFormState } from '../formState'

type Props = {
  crews: SupportCrewFormState[]
  machines: Machine[]
  implementItems: Implement[]
  operators: Operator[]
  /** Problemele pe cheia echipajului (gol, resursă aleasă de două ori). */
  problems: Record<string, string>
  /** Ce propune template-ul ales, pe rol: tipurile acceptate și câte echipaje (T56). */
  rules?: Partial<Record<SupportCrewRole, TemplateCrewRule>>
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
  rules = {},
  readOnly = false,
  onChange,
}: Props) {
  const update = (key: string, patch: Partial<SupportCrewFormState>) =>
    onChange(crews.map((crew) => (crew.key === key ? { ...crew, ...patch } : crew)))

  const proposed = Object.values(rules)
  const countOf = (role: SupportCrewRole) => crews.filter((crew) => crew.role === role).length
  // un echipaj nou ia primul rol propus care nu și-a atins maximul
  const nextRole = proposed.find((rule) => countOf(rule.role) < rule.max)?.role ?? 'transport'
  const overMax = proposed.filter((rule) => countOf(rule.role) > rule.max)

  // utilajele și echipamentele acceptate de template pentru rol; cel deja ales rămâne în listă
  const machinesFor = (crew: SupportCrewFormState) => {
    const types = rules[crew.role]?.machineTypes ?? []
    if (types.length === 0) return machines
    return machines.filter((m) => types.includes(m.type) || String(m.id) === crew.machine_id)
  }
  const implementsFor = (crew: SupportCrewFormState) => {
    const types = rules[crew.role]?.implementTypes ?? []
    if (types.length === 0) return implementItems
    return implementItems.filter(
      (i) => types.includes(i.type) || String(i.id) === crew.implement_id
    )
  }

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
        {proposed.length > 0 && !readOnly && (
          <Typography sx={{ fontSize: '0.8rem', mt: 0.5 }}>
            <b>Propus de template:</b> {proposed.map((rule) => templateRuleLabel(rule)).join(' · ')}
          </Typography>
        )}
        {overMax.length > 0 && !readOnly && (
          <Typography sx={{ fontSize: '0.8rem', color: 'warning.dark', mt: 0.5 }}>
            {overMax
              .map(
                (rule) =>
                  `Template-ul propune cel mult ${rule.max} ${CREW_ROLE_LABELS[rule.role].toLowerCase()}; ai ${countOf(rule.role)}.`
              )
              .join(' ')}
          </Typography>
        )}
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
                {machinesFor(crew).map((m) => (
                  <MenuItem key={m.id} value={String(m.id)}>
                    {m.name} • {typeLabel(machineTypeOptions, m.type)}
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
                {implementsFor(crew).map((i) => (
                  <MenuItem key={i.id} value={String(i.id)}>
                    {i.name} • {typeLabel(implementTypeOptions, i.type)}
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
          onClick={() => onChange([...crews, newSupportCrew(nextRole)])}
          sx={{ alignSelf: 'flex-start' }}
        >
          Adaugă echipaj de sprijin
        </Button>
      )}
    </Stack>
  )
}

const typeLabel = (options: ReadonlyArray<{ label: string; value: string }>, value: string) =>
  options.find((o) => o.value === value)?.label ?? value

/** „Transport 1–2 (Tractor, Camionetă cu Remorcă)”. */
function templateRuleLabel(rule: TemplateCrewRule) {
  const machines = rule.machineTypes.map((t) => typeLabel(machineTypeOptions, t)).join(', ')
  const tools = rule.implementTypes.map((t) => typeLabel(implementTypeOptions, t)).join(', ')
  const assets = [machines, tools].filter(Boolean).join(' cu ')
  return `${CREW_ROLE_LABELS[rule.role]} ${crewCountLabel(rule.min, rule.max)}${assets ? ` (${assets})` : ''}`
}
