import { Box, Tooltip, Typography } from '@mui/material'
import { formatNumber } from '../components/cropFormat'
import type { SeasonPoint } from './catalogStats'

type SeasonYieldBarsProps = {
  points: SeasonPoint[]
  color: string
  unit: string
  /** Randamentul culturii pe sezoane, ca reper (linia întreruptă) pentru un hibrid. */
  reference?: SeasonPoint[]
  height?: number
}

const oneDecimal = new Intl.NumberFormat('ro-RO', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/** Randamentul pe sezoane, câte o coloană; sezonul nerecoltat rămâne gol, cu chenar punctat. */
export default function SeasonYieldBars({
  points,
  color,
  unit,
  reference,
  height = 80,
}: SeasonYieldBarsProps) {
  const referenceOf = (seasonId: number) =>
    reference?.find((point) => point.seasonId === seasonId)?.yieldPerHa ?? null
  const max = Math.max(
    ...points.flatMap((point) => [point.yieldPerHa ?? 0, referenceOf(point.seasonId) ?? 0]),
    0.01
  )
  return (
    <Box component="ul" sx={{ display: 'flex', gap: 1, m: 0, p: 0, listStyle: 'none' }}>
      {points.map((point) => {
        const average = referenceOf(point.seasonId)
        const value =
          point.yieldPerHa != null
            ? `${formatNumber(point.yieldPerHa, 2)} ${unit}/ha`
            : point.growing
              ? 'în câmp, nerecoltat'
              : 'fără producție'
        const details = [
          `${point.name}: ${value}`,
          `${formatNumber(point.areaHa, 0)} ha semănate`,
          average != null ? `media culturii ${formatNumber(average, 2)} ${unit}/ha` : null,
        ]
          .filter(Boolean)
          .join(' · ')
        return (
          <Tooltip key={point.seasonId} title={details} arrow>
            <Box
              component="li"
              tabIndex={0}
              aria-label={details}
              sx={{
                flex: '1 1 0',
                minWidth: 0,
                maxWidth: 72,
                textAlign: 'center',
                borderRadius: 1,
                '&:hover .bar': { filter: 'brightness(.93)' },
                '&:focus-visible': { outline: '2px solid #2d8653', outlineOffset: 2 },
              }}
            >
              <Box
                sx={{
                  position: 'relative',
                  height,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Box
                  className="bar"
                  sx={{
                    mx: 'auto',
                    width: '70%',
                    maxWidth: 32,
                    borderRadius: '4px 4px 0 0',
                    ...(point.yieldPerHa != null
                      ? {
                          height: (point.yieldPerHa / max) * (height - 4),
                          bgcolor: color,
                          transition: 'height .25s ease',
                        }
                      : { height: 24, border: '1px dashed #9fb0a6', borderBottom: 0 }),
                  }}
                />
                {average != null && (
                  <Box
                    sx={{
                      position: 'absolute',
                      left: '4%',
                      right: '4%',
                      bottom: (average / max) * (height - 4),
                      borderTop: '2px dashed #0d1f17',
                    }}
                  />
                )}
              </Box>
              {/* cifra stă sub coloană, ca linia mediei să nu treacă peste ea */}
              <Typography sx={{ mt: 0.5, fontSize: '0.8rem', fontWeight: 600, lineHeight: 1.3 }}>
                {point.yieldPerHa != null ? oneDecimal.format(point.yieldPerHa) : '-'}
              </Typography>
              <Typography noWrap sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                {point.label}
              </Typography>
            </Box>
          </Tooltip>
        )
      })}
    </Box>
  )
}
