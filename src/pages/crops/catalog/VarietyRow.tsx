import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import {
  ArchiveOutlined,
  DeleteOutlined,
  EditOutlined,
  ExpandMoreOutlined,
  UnarchiveOutlined,
} from '@mui/icons-material'
import { Box, Button, ButtonBase, Chip, Collapse, Link, Stack, Typography } from '@mui/material'
import type { CropVariety, FieldCrop } from '../../../api/crops.api'
import FieldLink from '../../../components/FieldLink'
import { formatNumber, VARIETY_KIND_LABEL } from '../components/cropFormat'
import SeasonYieldBars from './SeasonYieldBars'
import { sumArea, type SeasonPoint } from './catalogStats'

type VarietyRowProps = {
  variety: CropVariety
  color: string
  open: boolean
  onToggle: () => void
  /** Cel mai bun randament mediu al culturii: capătul barelor. */
  maxYield: number
  best: boolean
  points: SeasonPoint[]
  cropPoints: SeasonPoint[]
  /** Terenurile pe care e semănat în sezonul curent. */
  seasonCrops: FieldCrop[]
  canWrite: boolean
  saving: boolean
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
}

function usageLabel(variety: CropVariety) {
  const fields = variety.field_crops_count === 1 ? 'o dată' : `de ${variety.field_crops_count} ori`
  const seasons = variety.seasons_count === 1 ? 'un sezon' : `${variety.seasons_count} sezoane`
  return `${fields}, în ${seasons}, pe ${formatNumber(variety.total_area_ha, 0)} ha în total`
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{label}</Typography>
      <Box sx={{ fontSize: '0.875rem' }}>{children}</Box>
    </Box>
  )
}

/** Un hibrid sau soi: pe rând, comparația cu ceilalți; deschis, istoricul, terenurile și acțiunile. */
export default function VarietyRow({
  variety,
  color,
  open,
  onToggle,
  maxYield,
  best,
  points,
  cropPoints,
  seasonCrops,
  canWrite,
  saving,
  onEdit,
  onArchive,
  onDelete,
}: VarietyRowProps) {
  const panelId = `variety-${variety.id}`
  const avgYield = variety.avg_yield_per_ha
  const seasonArea = sumArea(seasonCrops)
  const origin = [variety.producer, variety.maturity_group].filter(Boolean).join(' · ')

  return (
    <Box
      component="li"
      sx={{
        border: '1px solid',
        borderColor: open ? 'primary.light' : 'divider',
        borderRadius: 1.5,
        overflow: 'hidden',
        transition: 'border-color .15s',
      }}
    >
      <ButtonBase
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        sx={{
          width: '100%',
          textAlign: 'left',
          px: 2,
          py: 1.5,
          display: 'grid',
          alignItems: 'center',
          columnGap: 2,
          rowGap: 1,
          gridTemplateColumns: { xs: '1fr auto', sm: 'minmax(0, 1.2fr) minmax(0, 1fr) 84px 24px' },
          '&:hover': { bgcolor: '#f7faf8' },
          '&.Mui-focusVisible': { bgcolor: '#eef5f0' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{variety.name}</Typography>
            <Chip
              size="small"
              variant="outlined"
              label={VARIETY_KIND_LABEL[variety.kind]}
              sx={{ height: 20, fontSize: '0.7rem' }}
            />
            {best && (
              <Chip
                size="small"
                label="Cea mai mare medie"
                sx={{ height: 20, fontSize: '0.7rem', bgcolor: '#dff3e6', color: '#134a2c' }}
              />
            )}
          </Stack>
          <Typography noWrap sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
            {origin || 'Fără detalii'}
          </Typography>
        </Box>

        <Box sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, gridRow: { xs: 2, sm: 'auto' } }}>
          {avgYield != null ? (
            <>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                  {formatNumber(avgYield, 2)} {variety.yield_unit}/ha
                </Typography>
                {/* pe telefon, coloana „În sezon” nu încape */}
                {seasonArea > 0 && (
                  <Typography
                    sx={{
                      display: { xs: 'block', sm: 'none' },
                      fontSize: '0.8rem',
                      color: 'text.secondary',
                    }}
                  >
                    {formatNumber(seasonArea, 0)} ha în sezon
                  </Typography>
                )}
              </Stack>
              <Box aria-hidden sx={{ mt: 0.5, height: 6, borderRadius: 3, bgcolor: '#eaf0ec' }}>
                <Box
                  sx={{
                    width: `${(avgYield / maxYield) * 100}%`,
                    height: 1,
                    borderRadius: 3,
                    bgcolor: color,
                    transition: 'width .25s ease',
                  }}
                />
              </Box>
            </>
          ) : (
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
              {variety.field_crops_count === 0 ? 'Nesemănat încă' : 'Nerecoltat încă'}
            </Typography>
          )}
        </Box>

        <Box
          sx={{
            textAlign: 'right',
            gridColumn: { xs: 1, sm: 'auto' },
            display: { xs: 'none', sm: 'block' },
          }}
        >
          <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
            {seasonArea > 0 ? `${formatNumber(seasonArea, 0)} ha` : '-'}
          </Typography>
        </Box>

        <ExpandMoreOutlined
          aria-hidden
          sx={{
            color: 'text.secondary',
            gridColumn: { xs: 2, sm: 'auto' },
            gridRow: { xs: 1, sm: 'auto' },
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform .2s',
          }}
        />
      </ButtonBase>

      <Collapse in={open} id={panelId} unmountOnExit>
        <Box sx={{ px: 2, pb: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
          <Box
            sx={{
              display: 'grid',
              gap: 3,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
            }}
          >
            {points.length > 0 ? (
              <Box>
                <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 1 }}>
                  Randament pe sezoane, {variety.yield_unit}/ha · linia întreruptă e media culturii
                </Typography>
                <SeasonYieldBars
                  points={points}
                  reference={cropPoints}
                  color={color}
                  unit={variety.yield_unit}
                />
              </Box>
            ) : (
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Istoricul apare după ce alegi acest hibrid la o{' '}
                <Link component={RouterLink} to="/crops">
                  cultură de pe teren
                </Link>
                .
              </Typography>
            )}

            <Stack spacing={1.5}>
              {variety.field_crops_count > 0 && <Fact label="Semănat">{usageLabel(variety)}</Fact>}
              {seasonCrops.length > 0 && (
                <Fact label={`Terenuri în sezonul curent (${seasonCrops.length})`}>
                  {seasonCrops.map((item, index) => (
                    <span key={item.id}>
                      {index > 0 && ', '}
                      <FieldLink fieldId={item.field_id} name={item.field_name} />
                    </span>
                  ))}
                </Fact>
              )}
              <Fact label="Sămânță în stoc">
                {variety.seed_resources.length === 0
                  ? 'Nicio sămânță legată de el'
                  : variety.seed_resources.map((seed) => (
                      <div key={seed.resource_id}>
                        {formatNumber(seed.quantity, 1)} {seed.unit} · {seed.name}
                      </div>
                    ))}
              </Fact>
              {variety.notes && <Fact label="Observații">{variety.notes}</Fact>}
            </Stack>
          </Box>

          {canWrite && (
            <Stack direction="row" useFlexGap sx={{ mt: 2, gap: 1, flexWrap: 'wrap' }}>
              <Button size="small" variant="outlined" startIcon={<EditOutlined />} onClick={onEdit}>
                Editează
              </Button>
              <Button
                size="small"
                disabled={saving}
                startIcon={variety.archived ? <UnarchiveOutlined /> : <ArchiveOutlined />}
                onClick={onArchive}
              >
                {variety.archived ? 'Scoate din arhivă' : 'Arhivează'}
              </Button>
              {variety.field_crops_count === 0 && (
                <Button
                  size="small"
                  color="error"
                  startIcon={<DeleteOutlined />}
                  onClick={onDelete}
                >
                  Șterge
                </Button>
              )}
            </Stack>
          )}
        </Box>
      </Collapse>
    </Box>
  )
}
