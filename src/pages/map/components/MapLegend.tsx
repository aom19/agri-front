import { Fragment } from 'react'
import { Box, ButtonBase, Card, Stack, Typography } from '@mui/material'
import { formatHa, formatInt } from '../../reports/reportUtils'

export type MapLegendItem = {
  key: string
  color: string
  label: string
  count: number
  areaHa?: number
  /** contur gros, ca pe hartă (lucrările în desfășurare) */
  thickBorder?: boolean
  /** grupa rândului: rândurile consecutive din aceeași grupă apar sub un singur titlu */
  group?: string
}

type MapLegendProps = {
  title: string
  items: MapLegendItem[]
  emptyText?: string
  /** rândul ales: terenurile lui sunt evidențiate pe hartă */
  activeKey?: string | null
  /** apăsarea unui rând îl alege; a doua apăsare pe același rând renunță la evidențiere */
  onToggle?: (key: string | null) => void
  /** Rândul de îndrumare de sub titlu; implicit, cum se evidențiază un rând. */
  hint?: string
}

export default function MapLegend({
  title,
  items,
  emptyText = 'Nimic de afișat.',
  activeKey = null,
  onToggle,
  hint = 'Apasă pe un rând ca să-i evidențiezi terenurile pe hartă.',
}: MapLegendProps) {
  return (
    <Card component="section" aria-label={title} sx={{ p: 2 }}>
      <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{title}</Typography>
      {onToggle && (
        <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem', mb: 1 }}>{hint}</Typography>
      )}
      {items.length === 0 ? (
        <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>{emptyText}</Typography>
      ) : (
        <Stack spacing={0.25}>
          {items.map((item, index) => {
            const groupTitle =
              item.group && item.group !== items[index - 1]?.group ? item.group : null
            const active = item.key === activeKey
            const dimmed = activeKey != null && !active
            const disabled = !onToggle || item.count === 0
            const row = (
              <ButtonBase
                key={item.key}
                disabled={disabled}
                aria-pressed={onToggle ? active : undefined}
                onClick={() => onToggle?.(active ? null : item.key)}
                sx={{
                  display: 'flex',
                  gap: 1.25,
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  width: '100%',
                  px: 1,
                  py: 0.5,
                  borderRadius: 1,
                  opacity: dimmed || item.count === 0 ? 0.5 : 1,
                  bgcolor: active ? 'action.selected' : 'transparent',
                  outline: active ? '1px solid' : 'none',
                  outlineColor: 'divider',
                  '&:hover': { bgcolor: disabled ? 'transparent' : 'action.hover' },
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 16,
                    height: 16,
                    flexShrink: 0,
                    borderRadius: 0.5,
                    bgcolor: item.color,
                    opacity: 0.85,
                    border: item.thickBorder ? '3px solid' : '1px solid',
                    borderColor: 'rgba(0,0,0,0.35)',
                  }}
                />
                <Typography sx={{ flex: 1, fontSize: '0.85rem', fontWeight: active ? 700 : 400 }}>
                  {item.label}
                </Typography>
                <Typography
                  component="span"
                  sx={{ fontSize: '0.8rem', color: 'text.secondary', whiteSpace: 'nowrap' }}
                >
                  {formatInt(item.count)} {item.count === 1 ? 'teren' : 'terenuri'}
                  {item.areaHa != null && item.count > 0 && ` · ${formatHa(item.areaHa)}`}
                </Typography>
              </ButtonBase>
            )
            if (!groupTitle) return row
            return (
              <Fragment key={item.key}>
                <Typography
                  component="h3"
                  sx={{
                    px: 1,
                    pt: index === 0 ? 0.5 : 1.25,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'text.secondary',
                  }}
                >
                  {groupTitle}
                </Typography>
                {row}
              </Fragment>
            )
          })}
        </Stack>
      )}
    </Card>
  )
}
