import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Box, Tab, Tabs, Typography } from '@mui/material'
import { EventNoteOutlined, GrassOutlined } from '@mui/icons-material'
import MapCropsTab from './tabs/MapCropsTab'
import MapWorksTab from './tabs/MapWorksTab'

type TabKey = 'crops' | 'works'

export default function MapPage() {
  // Starea paginii stă în URL (tab, sezon, teren ales, rândul evidențiat din legendă), ca un
  // link să deschidă aceeași hartă.
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: TabKey = searchParams.get('tab') === 'works' ? 'works' : 'crops'
  const selectedId = searchParams.get('field')
  const seasonId = searchParams.get('season_id') ?? ''
  const highlightKey = searchParams.get('highlight')

  const setParams = useCallback(
    (patch: Record<string, string | null>) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [name, value] of Object.entries(patch)) {
            if (value) next.set(name, value)
            else next.delete(name)
          }
          return next
        },
        { replace: true }
      ),
    [setSearchParams]
  )
  const highlight = useCallback((key: string | null) => setParams({ highlight: key }), [setParams])
  const selectField = useCallback(
    (fieldId: string | null) => setParams({ field: fieldId }),
    [setParams]
  )

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '1.5rem', color: '#0d1f17' }}>
          Hartă fermă
        </Typography>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
          Terenurile colorate după cultura din sezon sau după etapa în care se află acum. Apasă pe
          un teren pentru detalii.
        </Typography>
      </Box>

      <Tabs
        value={tab}
        // evidențierea ține de legenda tab-ului, deci se pierde la schimbarea lui
        onChange={(_, value: TabKey) =>
          setParams({ tab: value === 'crops' ? null : value, highlight: null })
        }
        aria-label="Tipul hărții"
        sx={{ mb: 2 }}
      >
        <Tab value="crops" label="Culturi" icon={<GrassOutlined />} iconPosition="start" />
        <Tab value="works" label="Lucrări" icon={<EventNoteOutlined />} iconPosition="start" />
      </Tabs>

      {tab === 'crops' ? (
        <MapCropsTab
          seasonId={seasonId}
          onSeasonChange={(value) => setParams({ season_id: value })}
          selectedId={selectedId}
          onSelect={selectField}
          highlightKey={highlightKey}
          onHighlight={highlight}
        />
      ) : (
        <MapWorksTab
          selectedId={selectedId}
          onSelect={selectField}
          highlightKey={highlightKey}
          onHighlight={highlight}
        />
      )}
    </Box>
  )
}
