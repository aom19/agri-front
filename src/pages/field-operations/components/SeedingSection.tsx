import {
  Alert,
  Box,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { SeedingInfo } from '../../../api/fieldOperation.api'
import { formatQuantity } from '../completion.helpers'

type SeedingSectionProps = {
  seeding: SeedingInfo
  /** Norma template-ului conține semințe (una sau mai multe). */
  hasSeedNorm: boolean
  /** Sămânța care se scade: cea din normă sau cea aleasă aici; null = niciuna. */
  seedId: number | null
  /** Cantitatea care se scade, în unitatea seminței. */
  quantity: number | null
  /** Fără sămânță în normă, cantitatea se scrie aici. */
  manualQuantity: string
  /** Resursele se scad din stoc la finalizare. */
  consume: boolean
  replaceVariety: boolean
  canChooseSeed: boolean
  canChangeVariety: boolean
  onSeedChange: (seedId: number | null) => void
  onManualQuantityChange: (value: string) => void
  onReplaceVarietyChange: (value: boolean) => void
}

// Semănatul leagă stocul de cultură (T150): sămânța scăzută spune ce hibrid s-a semănat. Cultura
// fără hibrid îl primește singură; un hibrid ales deja se schimbă doar cu bifa de aici.
export default function SeedingSection({
  seeding,
  hasSeedNorm,
  seedId,
  quantity,
  manualQuantity,
  consume,
  replaceVariety,
  canChooseSeed,
  canChangeVariety,
  onSeedChange,
  onManualQuantityChange,
  onReplaceVarietyChange,
}: SeedingSectionProps) {
  const seed = seeding.seeds.find((option) => option.resource_id === seedId)
  // un amestec în normă: cantitățile se schimbă din lista resurselor, hibridul se alege pe cultură
  const isMix = hasSeedNorm && seeding.seed_resource_id == null
  const sownId = isMix ? null : (seed?.variety_id ?? seeding.template_variety_id)
  const sownName = seed?.variety_id ? seed.variety_name : seeding.template_variety_name
  const differs = sownId != null && seeding.variety_id != null && sownId !== seeding.variety_id
  const missing = consume && seed && quantity != null && quantity > seed.stock

  return (
    <Box component="section" aria-label="Sămânța folosită">
      <Typography sx={{ fontWeight: 800, mb: 1 }}>Ce s-a semănat</Typography>
      <Stack spacing={1.5}>
        {isMix ? (
          <Typography sx={{ fontSize: '0.85rem' }}>
            Template-ul are mai multe semințe; cantitățile sunt în lista resurselor de mai jos.
          </Typography>
        ) : canChooseSeed && seeding.seeds.length > 0 ? (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              select
              label="Sămânța din stoc"
              value={seedId ?? ''}
              onChange={(event) =>
                onSeedChange(event.target.value === '' ? null : Number(event.target.value))
              }
              size="small"
              fullWidth
              // pe telefon numele lung ascunde stocul din listă
              helperText={seed && `În stoc: ${formatQuantity(seed.stock)} ${seed.unit}`}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              {!hasSeedNorm && <MenuItem value="">Nu scad sămânță din stoc</MenuItem>}
              {seeding.seeds.map((option) => (
                <MenuItem key={option.resource_id} value={option.resource_id}>
                  {option.name} · în stoc {formatQuantity(option.stock)} {option.unit}
                </MenuItem>
              ))}
            </TextField>
            {!hasSeedNorm && seed && (
              <TextField
                label={`Cantitate (${seed.unit})`}
                value={manualQuantity}
                onChange={(event) => onManualQuantityChange(event.target.value)}
                size="small"
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                sx={{ width: { xs: '100%', sm: 190 }, flexShrink: 0 }}
              />
            )}
          </Stack>
        ) : (
          <Typography sx={{ fontSize: '0.9rem' }}>
            {seed
              ? `${seed.name} · în stoc ${formatQuantity(seed.stock)} ${seed.unit}`
              : 'Nicio sămânță legată de lucrare.'}
          </Typography>
        )}

        {missing && (
          <Alert severity="error">
            Stocul nu ajunge: trebuie {formatQuantity(quantity)} {seed.unit}, sunt{' '}
            {formatQuantity(seed.stock)} {seed.unit}.{' '}
            {canChooseSeed
              ? 'Alege altă sămânță, corectează cantitatea sau înregistrează întâi achiziția.'
              : 'Spune-i managerului, ca să corecteze stocul.'}
          </Alert>
        )}

        {differs ? (
          <Alert severity="warning">
            Pe {seeding.crop_name} e ales hibridul {seeding.variety_name}, iar acum se seamănă{' '}
            {sownName}.{' '}
            {canChangeVariety ? (
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={replaceVariety}
                    onChange={(event) => onReplaceVarietyChange(event.target.checked)}
                  />
                }
                label={`Schimbă hibridul culturii în ${sownName}`}
                sx={{ display: 'flex' }}
              />
            ) : (
              `Cultura rămâne cu ${seeding.variety_name}; spune-i managerului dacă trebuie schimbat.`
            )}
          </Alert>
        ) : (
          <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
            {sownId == null
              ? seeding.variety_id == null
                ? `Cultura ${seeding.crop_name} rămâne fără hibrid: sămânța nu e legată de unul.`
                : `Hibridul culturii rămâne ${seeding.variety_name}.`
              : seeding.variety_id == null
                ? `Cultura ${seeding.crop_name} primește hibridul ${sownName}.`
                : `Hibridul e cel ales pe cultură: ${sownName}.`}
            {seeding.planted_at == null && ' Data semănatului se completează singură.'}
          </Typography>
        )}
      </Stack>
    </Box>
  )
}
