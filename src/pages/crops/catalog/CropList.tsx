import { useEffect, useRef } from 'react'
import { Box, ButtonBase, Typography } from '@mui/material'
import { formatNumber } from '../components/cropFormat'
import CropBadge from './CropBadge'
import type { CatalogCrop } from './catalogStats'

type CropListProps = {
  items: CatalogCrop[]
  selectedId: number | undefined
  onSelect: (item: CatalogCrop) => void
}

function varietiesLabel({ varieties, matches }: CatalogCrop) {
  if (matches.length > 0) return matches.map((variety) => variety.name).join(', ')
  const active = varieties.filter((variety) => !variety.archived).length
  if (active === 0) return 'Fără hibrizi'
  return active === 1 ? '1 hibrid sau soi' : `${active} hibrizi și soiuri`
}

/** Culturile, cu suprafața din sezon. Pe telefon stau pe un rând care se derulează lateral. */
export default function CropList({ items, selectedId, onSelect }: CropListProps) {
  const listRef = useRef<HTMLElement>(null)
  // pe telefon, cultura deschisă dintr-un link poate fi în afara rândului vizibil
  useEffect(() => {
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && current) list.scrollLeft = current.offsetLeft - list.offsetLeft
  }, [selectedId])
  const maxArea = Math.max(...items.map((item) => item.seasonAreaHa), 1)
  return (
    <Box
      component="nav"
      ref={listRef}
      aria-label="Culturi"
      sx={{
        display: 'flex',
        flexDirection: { xs: 'row', md: 'column' },
        gap: 1,
        overflowX: { xs: 'auto', md: 'visible' },
        scrollSnapType: { xs: 'x proximity', md: 'none' },
        pb: { xs: 1, md: 0 },
      }}
    >
      {items.map((item) => {
        const selected = item.crop.id === selectedId
        return (
          <ButtonBase
            key={item.crop.id}
            onClick={() => onSelect(item)}
            aria-current={selected ? 'true' : undefined}
            sx={{
              flexShrink: 0,
              width: { xs: 232, md: '100%' },
              scrollSnapAlign: 'start',
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              p: 1.25,
              textAlign: 'left',
              borderRadius: 1.5,
              border: '1px solid',
              borderColor: selected ? 'primary.main' : 'divider',
              boxShadow: selected ? 'inset 0 0 0 1px #1a5c38' : 'none',
              bgcolor: 'background.paper',
              transition: 'border-color .15s, background-color .15s',
              '&:hover': { borderColor: 'primary.light', bgcolor: '#f7faf8' },
              '&.Mui-focusVisible': { outline: '2px solid #2d8653', outlineOffset: 2 },
            }}
          >
            <CropBadge crop={item.crop} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'space-between' }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  {item.crop.name}
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {item.seasonAreaHa > 0 ? `${formatNumber(item.seasonAreaHa, 0)} ha` : ''}
                </Typography>
              </Box>
              <Typography noWrap sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {varietiesLabel(item)}
                {item.seasonAreaHa === 0 && ' · nesemănată în sezon'}
              </Typography>
              {item.seasonAreaHa > 0 && (
                <Box
                  aria-hidden
                  sx={{
                    mt: 0.75,
                    height: 4,
                    borderRadius: 2,
                    bgcolor: '#eaf0ec',
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      width: `${(item.seasonAreaHa / maxArea) * 100}%`,
                      height: 1,
                      borderRadius: 2,
                      bgcolor: item.crop.color,
                    }}
                  />
                </Box>
              )}
            </Box>
          </ButtonBase>
        )
      })}
    </Box>
  )
}
