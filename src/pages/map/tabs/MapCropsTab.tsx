import { useCallback, useMemo } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Box, Button, Grid, Skeleton, Stack } from '@mui/material'
import type { MapCropProperties } from '../../../api/map.api'
import { useMapCrops } from '../../../hooks/useMap'
import { formatDateTime, formatIsoDay } from '../../../utils/dateFormat'
import { ReportError } from '../../reports/components/ReportStates'
import { formatHa, formatInt } from '../../reports/reportUtils'
import MapLegend from '../components/MapLegend'
import MapSidePanel, { PanelRow } from '../components/MapSidePanel'
import ParcelMap, { type ParcelTooltip } from '../components/ParcelMap'
import { NO_CROP_COLOR, cropKey, cropStyle, withHighlight } from '../mapStyles'
import { MAP_HEIGHT, SELECT_HINT, SIDE_COLUMN_SX } from '../mapLayout'

type MapCropsTabProps = {
  /** sezonul din URL; gol = sezonul activ (ales de API); selectorul e în antetul paginii */
  seasonId: string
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
  const crop = properties.crop_name
    ? [properties.crop_name, properties.variety_name].filter(Boolean).join(' · ')
    : 'Fără cultură în sezon'
  const lines = [crop, formatHa(properties.area_ha)]
  if (properties.days_since_seeding != null) {
    lines.push(`Semănat acum ${daysLabel(properties.days_since_seeding)}`)
  }
  return { title: properties.name, lines }
}

export default function MapCropsTab({
  seasonId,
  selectedId,
  onSelect,
  highlightKey,
  onHighlight,
}: MapCropsTabProps) {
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
  if (isError) {
    return (
      <ReportError
        message="Nu am putut încărca harta culturilor. Verifică conexiunea, apoi reîncearcă."
        onRetry={() => refetch()}
      />
    )
  }
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 8 }}>
        {isPending ? (
          <Skeleton variant="rounded" sx={{ height: MAP_HEIGHT }} />
        ) : (
          <ParcelMap
            features={data.features}
            getStyle={style}
            getTooltip={cropTooltip}
            selectedId={selectedId}
            onSelect={select}
            height={MAP_HEIGHT}
            fitAllButton
          />
        )}
      </Grid>
      <Grid size={{ xs: 12, md: 4 }} sx={SIDE_COLUMN_SX}>
        <Stack spacing={2} useFlexGap>
          <MapLegend
            title="Culturi"
            items={legend}
            activeKey={highlightKey}
            onToggle={onHighlight}
            hint={selected ? undefined : SELECT_HINT}
            emptyText="Niciun teren nu are cultură în acest sezon."
          />
          {/* pe telefon, detaliile terenului ales vin înaintea legendei */}
          {selected && (
            <Box sx={{ order: { xs: -1, md: 0 } }}>
              <MapSidePanel
                title={selected.name}
                fieldId={selected.field_id}
                subtitle={season ? season.name : undefined}
                onClose={() => onSelect(null)}
              >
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
                  {selected.variety_name && (
                    <PanelRow label="Hibrid / soi" value={selected.variety_name} />
                  )}
                  <PanelRow label="Semănat" value={formatIsoDay(selected.seeded_at)} />
                  <PanelRow label="De la semănat" value={daysLabel(selected.days_since_seeding)} />
                  <PanelRow label="Suprafață" value={formatHa(selected.area_ha)} />
                  <PanelRow
                    label="Ultima lucrare"
                    value={
                      selected.last_work_label
                        ? `${selected.last_work_label}, ${formatDateTime(selected.last_work_date)}`
                        : '-'
                    }
                  />
                  <Button
                    size="small"
                    fullWidth
                    component={RouterLink}
                    to={season ? `/crops?season_id=${season.id}` : '/crops'}
                    sx={{ mt: 2 }}
                  >
                    Culturile sezonului
                  </Button>
                </>
              </MapSidePanel>
            </Box>
          )}
        </Stack>
      </Grid>
    </Grid>
  )
}
