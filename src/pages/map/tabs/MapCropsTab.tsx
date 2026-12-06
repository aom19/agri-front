import { useCallback, useMemo } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Box, Button, Card, Grid, MenuItem, Skeleton, Stack, TextField } from '@mui/material'
import type { MapCropProperties } from '../../../api/map.api'
import { useSeasons } from '../../../hooks/useCrops'
import { useMapCrops } from '../../../hooks/useMap'
import { formatDateTime, formatIsoDay } from '../../../utils/dateFormat'
import { ReportError } from '../../reports/components/ReportStates'
import { formatHa, formatInt } from '../../reports/reportUtils'
import MapLegend from '../components/MapLegend'
import MapSidePanel, { PanelRow } from '../components/MapSidePanel'
import ParcelMap, { type ParcelTooltip } from '../components/ParcelMap'
import { NO_CROP_COLOR, cropKey, cropStyle, withHighlight } from '../mapStyles'

type MapCropsTabProps = {
  /** sezonul din URL; gol = sezonul activ (ales de API) */
  seasonId: string
  onSeasonChange: (seasonId: string) => void
  selectedId: string | null
  onSelect: (fieldId: string | null) => void
  /** cultura aleasă în legendă (id sau `none`), evidențiată pe hartă */
  highlightKey: string | null
  onHighlight: (key: string | null) => void
}

function daysLabel(days: number | null) {
  if (days == null) return '-'
  return days === 1 ? 'o zi' : `${formatInt(days)} zile`
}

function cropTooltip(properties: MapCropProperties): ParcelTooltip {
  const lines = [properties.crop_name ?? 'Fără cultură în sezon', formatHa(properties.area_ha)]
  if (properties.days_since_seeding != null) {
    lines.push(`Semănat acum ${daysLabel(properties.days_since_seeding)}`)
  }
  return { title: properties.name, lines }
}

export default function MapCropsTab({
  seasonId,
  onSeasonChange,
  selectedId,
  onSelect,
  highlightKey,
  onHighlight,
}: MapCropsTabProps) {
  const { data: seasons } = useSeasons()
  const { data, isPending, isError, refetch } = useMapCrops(seasonId ? Number(seasonId) : undefined)
  const select = useCallback((p: MapCropProperties) => onSelect(p.field_id), [onSelect])
  const style = useCallback(
    (p: MapCropProperties, isSelected: boolean) =>
      withHighlight(cropStyle(p, isSelected), cropKey(p), highlightKey),
    [highlightKey]
  )

  const selected = useMemo(
    () => data?.features.find((f) => f.properties.field_id === selectedId)?.properties ?? null,
    [data, selectedId]
  )
  const legend = useMemo(() => {
    if (!data) return []
    const items = data.summary.map((s) => ({
      key: String(s.crop_id),
      color: s.color,
      label: s.crop_name,
      count: s.fields_count,
      areaHa: s.total_area_ha,
    }))
    if (data.fields_without_crop > 0) {
      items.push({
        key: 'none',
        color: NO_CROP_COLOR,
        label: 'Fără cultură',
        count: data.fields_without_crop,
        areaHa: data.fields_without_crop_area_ha,
      })
    }
    return items
  }, [data])

  const season = data?.season
  return (
    <Stack spacing={2}>
      <Card component="section" aria-label="Filtre hartă culturi" sx={{ p: 2 }}>
        <TextField
          select
          size="small"
          label="Sezon"
          value={seasonId || (season ? String(season.id) : '')}
          onChange={(event) => onSeasonChange(event.target.value)}
          sx={{ minWidth: 240 }}
          helperText="Schimbă sezonul ca să vezi rotația culturilor"
        >
          {(seasons ?? []).map((item) => (
            <MenuItem key={item.id} value={String(item.id)}>
              {item.name}
              {item.is_active ? ' (activ)' : ''}
            </MenuItem>
          ))}
        </TextField>
      </Card>

      {isError ? (
        <ReportError
          message="Nu am putut încărca harta culturilor. Verifică conexiunea, apoi reîncearcă."
          onRetry={() => refetch()}
        />
      ) : (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 8 }}>
            {isPending ? (
              <Skeleton variant="rounded" height={560} />
            ) : (
              <ParcelMap
                features={data.features}
                getStyle={style}
                getTooltip={cropTooltip}
                selectedId={selectedId}
                onSelect={select}
              />
            )}
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={2} sx={{ height: '100%' }}>
              <Box sx={{ flex: 1, minHeight: 220 }}>
                <MapSidePanel
                  title={selected?.name}
                  fieldId={selected?.field_id}
                  subtitle={season ? season.name : undefined}
                  onClose={() => onSelect(null)}
                >
                  {selected && (
                    <>
                      <PanelRow
                        label="Cultură"
                        value={
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                            <Box
                              aria-hidden
                              sx={{
                                width: 12,
                                height: 12,
                                borderRadius: 0.5,
                                bgcolor: selected.color ?? NO_CROP_COLOR,
                              }}
                            />
                            <span>{selected.crop_name ?? 'Fără cultură'}</span>
                          </Stack>
                        }
                      />
                      <PanelRow label="Semănat" value={formatIsoDay(selected.seeded_at)} />
                      <PanelRow
                        label="De la semănat"
                        value={daysLabel(selected.days_since_seeding)}
                      />
                      <PanelRow label="Suprafață" value={formatHa(selected.area_ha)} />
                      <PanelRow
                        label="Ultima lucrare"
                        value={
                          selected.last_work_label
                            ? `${selected.last_work_label}, ${formatDateTime(selected.last_work_date)}`
                            : '-'
                        }
                      />
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ mt: 2, flexWrap: 'wrap' }}
                        useFlexGap
                      >
                        <Button
                          size="small"
                          variant="outlined"
                          component={RouterLink}
                          to={season ? `/crops?season_id=${season.id}` : '/crops'}
                        >
                          Culturile sezonului
                        </Button>
                        <Button size="small" component={RouterLink} to="/fields">
                          Terenuri
                        </Button>
                      </Stack>
                    </>
                  )}
                </MapSidePanel>
              </Box>
              <MapLegend
                title="Culturi"
                items={legend}
                activeKey={highlightKey}
                onToggle={onHighlight}
                emptyText="Niciun teren nu are cultură în acest sezon."
              />
            </Stack>
          </Grid>
        </Grid>
      )}
    </Stack>
  )
}
