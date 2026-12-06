import { useCallback, useMemo } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Link,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import type { MapFieldWork, MapWorkProperties } from '../../../api/map.api'
import { useMapFieldWorks, useMapWorks } from '../../../hooks/useMap'
import { formatDateTime } from '../../../utils/dateFormat'
import { ReportError } from '../../reports/components/ReportStates'
import { formatDecimal, formatHa, formatInt } from '../../reports/reportUtils'
import MapLegend, { type MapLegendItem } from '../components/MapLegend'
import MapSidePanel, { PanelRow } from '../components/MapSidePanel'
import ParcelMap, { type ParcelTooltip } from '../components/ParcelMap'
import {
  FIELD_WORK_STATUS_LABEL,
  NO_CROP_COLOR,
  stageKey,
  withHighlight,
  workStyle,
} from '../mapStyles'
import { MAP_HEIGHT, SELECT_HINT, SIDE_COLUMN_SX } from '../mapLayout'

type MapWorksTabProps = {
  selectedId: string | null
  onSelect: (fieldId: string | null) => void
  /** etapa aleasă în legendă (tipul operațiunii sau `none`), evidențiată pe hartă */
  highlightKey: string | null
  onHighlight: (key: string | null) => void
}

const formatLei = (value: number) => `${formatDecimal(value, 0)} lei`

function daysAgo(days: number | null) {
  if (days == null) return ''
  if (days === 0) return 'azi'
  return days === 1 ? 'acum o zi' : `acum ${formatInt(days)} zile`
}

/** „Recoltare (în lucru, începută acum 3 zile)” / „Semănat (ultima lucrare, acum 12 zile)” */
function stageText(properties: MapWorkProperties) {
  if (!properties.stage_label) return 'Nicio lucrare efectuată'
  const when = daysAgo(properties.days_in_stage)
  if (properties.stage_status === 'in_progress') {
    return `${properties.stage_label} (în lucru${when ? `, începută ${when}` : ''})`
  }
  return `${properties.stage_label} (ultima lucrare${when ? `, ${when}` : ''})`
}

function nextWorkText(properties: MapWorkProperties) {
  if (!properties.next_work_label) return null
  return `${properties.next_work_label}, ${formatDateTime(properties.next_work_date)}`
}

function workTooltip(properties: MapWorkProperties): ParcelTooltip {
  const lines = [stageText(properties), formatHa(properties.area_ha)]
  const next = nextWorkText(properties)
  if (next) lines.push(`Urmează: ${next}`)
  return { title: properties.name, lines }
}

function workInterval(work: MapFieldWork) {
  const start = work.actual_start_at ?? work.planned_start_at
  const end = work.actual_end_at ?? work.planned_end_at
  return `${formatDateTime(start)} – ${formatDateTime(end)}`
}

function FieldWorkItem({ work }: { work: MapFieldWork }) {
  const people = [work.machine_name, work.implement_name, work.operator_name].filter(Boolean)
  return (
    <Box sx={{ py: 1.25 }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Link
          component={RouterLink}
          to={`/field-operations/${work.id}`}
          sx={{ fontWeight: 600, fontSize: '0.9rem' }}
        >
          {work.type_label}
          {work.template_name ? ` · ${work.template_name}` : ''}
        </Link>
        <Chip size="small" label={FIELD_WORK_STATUS_LABEL[work.status] ?? work.status} />
      </Stack>
      <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
        {workInterval(work)}
      </Typography>
      {people.length > 0 && (
        <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
          {people.join(' · ')}
        </Typography>
      )}
      {work.resources.length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2, fontSize: '0.8rem' }}>
          {work.resources.map((res) => (
            <li key={res.resource_id}>
              {res.resource_name}: {formatDecimal(res.quantity, 2)} {res.unit}
              {res.cost != null && ` · ${formatLei(res.cost)}`}
            </li>
          ))}
        </Box>
      )}
      <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, mt: 0.5 }}>
        Cost: {formatLei(work.total_cost)}
      </Typography>
    </Box>
  )
}

export default function MapWorksTab({
  selectedId,
  onSelect,
  highlightKey,
  onHighlight,
}: MapWorksTabProps) {
  const { data, isPending, isError, refetch } = useMapWorks()
  const fieldWorks = useMapFieldWorks(selectedId)
  const select = useCallback((p: MapWorkProperties) => onSelect(p.field_id), [onSelect])
  const style = useCallback(
    (p: MapWorkProperties, isSelected: boolean) =>
      withHighlight(workStyle(p, isSelected), stageKey(p), highlightKey),
    [highlightKey]
  )

  const selected = useMemo(
    () => data?.features.find((f) => f.properties.field_id === selectedId)?.properties ?? null,
    [data, selectedId]
  )
  const legend = useMemo(() => {
    if (!data) return []
    const items: MapLegendItem[] = data.summary.map((s) => ({
      key: s.stage,
      color: s.color,
      label: s.in_progress_count > 0 ? `${s.label} (${s.in_progress_count} în lucru)` : s.label,
      count: s.fields_count,
      areaHa: s.total_area_ha,
      thickBorder: s.in_progress_count > 0,
      group: s.group_label || undefined,
    }))
    if (data.fields_without_works > 0) {
      items.push({
        key: 'none',
        color: NO_CROP_COLOR,
        label: 'Fără lucrări',
        group: 'Fără etapă',
        count: data.fields_without_works,
        areaHa: data.fields_without_works_area_ha,
      })
    }
    return items
  }, [data])

  if (isError) {
    return (
      <ReportError
        message="Nu am putut încărca harta lucrărilor. Verifică conexiunea, apoi reîncearcă."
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
            getTooltip={workTooltip}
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
            title="Etapa terenurilor"
            items={legend}
            activeKey={highlightKey}
            onToggle={onHighlight}
            hint={selected ? undefined : SELECT_HINT}
            emptyText="Nu există terenuri cu contur pe hartă."
          />
          {/* pe telefon, detaliile terenului ales vin înaintea legendei */}
          <Box sx={{ order: { xs: -1, md: 0 }, display: selected ? undefined : 'none' }}>
            <MapSidePanel
              title={selected?.name}
              fieldId={selected?.field_id}
              subtitle={formatHa(selected?.area_ha)}
              onClose={() => onSelect(null)}
            >
              {selected && (
                <>
                  <PanelRow
                    label="Etapa"
                    value={
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        <Box
                          aria-hidden
                          sx={{
                            width: 12,
                            height: 12,
                            borderRadius: 0.5,
                            bgcolor: selected.stage_color ?? NO_CROP_COLOR,
                          }}
                        />
                        <span>{selected.stage_label ?? 'Fără lucrări'}</span>
                      </Stack>
                    }
                  />
                  <PanelRow
                    label="Stare"
                    value={
                      selected.stage_status === 'in_progress'
                        ? 'În lucru'
                        : selected.stage_status === 'done'
                          ? 'Finalizată'
                          : '-'
                    }
                  />
                  <PanelRow
                    label={selected.stage_status === 'in_progress' ? 'Începută' : 'Finalizată la'}
                    value={formatDateTime(selected.stage_date)}
                  />
                  <PanelRow
                    label="Zile în etapă"
                    value={selected.days_in_stage == null ? '-' : formatInt(selected.days_in_stage)}
                  />
                  <PanelRow label="Urmează" value={nextWorkText(selected) ?? '-'} />
                  <Divider sx={{ my: 1.5 }} />
                  <Typography sx={{ fontWeight: 600, fontSize: '0.85rem', mb: 0.5 }}>
                    Ultimele lucrări
                  </Typography>
                  {fieldWorks.isPending ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                      <CircularProgress size={24} aria-label="Se încarcă lucrările" />
                    </Box>
                  ) : fieldWorks.isError ? (
                    <Alert severity="error">Nu am putut încărca lucrările terenului.</Alert>
                  ) : fieldWorks.data.works.length === 0 ? (
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
                      Terenul nu are lucrări.
                    </Typography>
                  ) : (
                    <Box sx={{ maxHeight: { xs: 420, md: 'none' }, overflowY: 'auto' }}>
                      {fieldWorks.data.works.map((work, index) => (
                        <Box key={work.id}>
                          {index > 0 && <Divider />}
                          <FieldWorkItem work={work} />
                        </Box>
                      ))}
                    </Box>
                  )}
                </>
              )}
            </MapSidePanel>
          </Box>
        </Stack>
      </Grid>
    </Grid>
  )
}
