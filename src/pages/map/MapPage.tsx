import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Box, MenuItem, Stack, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material'
import { EventNoteOutlined, GrassOutlined, InfoOutlined } from '@mui/icons-material'
import { useSeasons } from '../../hooks/useCrops'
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
  const { data: seasons } = useSeasons()
  // fără sezon în URL, harta culturilor arată sezonul activ
  const shownSeason = seasonId || String(seasons?.find((item) => item.is_active)?.id ?? '')
  const selectField = useCallback(
    (fieldId: string | null) => setParams({ field: fieldId }),
    [setParams]
  )

  return (
    <Box>
      {/* un singur rând deasupra hărții (T47): titlu, taburi, sezonul */}
      <Stack
        direction="row"
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 3, rowGap: 1, mb: 2 }}
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Typography
            component="h1"
            sx={{ fontWeight: 700, fontSize: '1.5rem', color: '#0d1f17', whiteSpace: 'nowrap' }}
          >
            Hartă fermă
          </Typography>
          <Tooltip title="Terenurile colorate după cultura din sezon sau după etapa în care se află acum. Apasă pe un teren pentru detalii; schimbă sezonul ca să vezi rotația culturilor.">
            <InfoOutlined
              tabIndex={0}
              aria-label="Despre hartă"
              sx={{ fontSize: 18, color: 'text.secondary' }}
            />
          </Tooltip>
        </Stack>
        <Tabs
          value={tab}
          // evidențierea ține de legenda tab-ului, deci se pierde la schimbarea lui
          onChange={(_, value: TabKey) =>
            setParams({ tab: value === 'crops' ? null : value, highlight: null })
          }
          aria-label="Tipul hărții"
          sx={{ minHeight: 40, '& .MuiTab-root': { minHeight: 40, py: 0.5 } }}
        >
          <Tab value="crops" label="Culturi" icon={<GrassOutlined />} iconPosition="start" />
          <Tab value="works" label="Lucrări" icon={<EventNoteOutlined />} iconPosition="start" />
        </Tabs>
        {tab === 'crops' && (
          <TextField
            select
            size="small"
            label="Sezon"
            value={shownSeason}
            onChange={(event) => setParams({ season_id: event.target.value })}
            sx={{ ml: { sm: 'auto' }, minWidth: 220 }}
          >
            {(seasons ?? []).map((item) => (
              <MenuItem key={item.id} value={String(item.id)}>
                {item.name}
                {item.is_active ? ' (activ)' : ''}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Stack>

      {tab === 'crops' ? (
        <MapCropsTab
          seasonId={seasonId}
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
