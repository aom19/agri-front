import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutationState } from '@tanstack/react-query'
import { Box, Button, Card, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material'
import { AddOutlined, AutoAwesomeOutlined } from '@mui/icons-material'
import type { AiAnalysis, CreateAiAnalysisPayload } from '../../../api/aiAnalysis.api'
import {
  CREATE_AI_ANALYSIS_KEY,
  useAiAnalyses,
  useAiAnalysis,
  useCreateAiAnalysis,
} from '../../../hooks/useAiAnalyses'
import { useSeasons } from '../../../hooks/useCrops'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useRoleCode } from '../../../hooks/useProfile'
import { ReportError } from '../components/ReportStates'
import AnalysisProgress from './ai/AnalysisProgress'
import AnalysisView from './ai/AnalysisView'
import NewAnalysisDialog from './ai/NewAnalysisDialog'
import { analysisOptionLabel } from './ai/aiAnalysis.helpers'

/** Analizele generate deja deschise o dată: una terminată cât tabul era închis se deschide la revenire. */
const openedCreated = new Set<number>()

function EmptyState({
  seasonName,
  canGenerate,
  onNew,
}: {
  seasonName: string | undefined
  canGenerate: boolean
  onNew: () => void
}) {
  return (
    <Card sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center' }}>
      <Box
        sx={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          bgcolor: 'rgba(45,134,83,0.1)',
          color: 'primary.main',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          mb: 1.5,
        }}
      >
        <AutoAwesomeOutlined />
      </Box>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
        Nicio analiză AI{seasonName ? ` pentru ${seasonName}` : ''}
      </Typography>
      <Typography sx={{ color: 'text.secondary', maxWidth: 560, mx: 'auto', mt: 1, mb: 2.5 }}>
        Analiza citește consumurile, costurile și recoltele sezonului și arată unde se pierd bani:
        motorină peste normă, doze mari, terenuri sub media fermei. Pentru fiecare recomandare vezi
        ce arată datele, cauzele posibile și ce faci.
      </Typography>
      {canGenerate ? (
        <Button variant="contained" startIcon={<AddOutlined />} onClick={onNew}>
          Analiză nouă
        </Button>
      ) : (
        <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
          Un manager sau un administrator poate genera prima analiză.
        </Typography>
      )}
    </Card>
  )
}

/**
 * Analiza AI (T24, redesign T65): analiza aleasă pe toată lățimea, istoricul ca selector sus,
 * formularul într-o fereastră „Analiză nouă”.
 */
export default function AiAnalysisTab() {
  const [searchParams, setSearchParams] = useSearchParams()
  const canGenerate = useHasPermission('ai_analysis:write')
  const isAdmin = useRoleCode() === 'admin'
  const { data: seasons } = useSeasons()
  const createAnalysis = useCreateAiAnalysis()
  const [dialogOpen, setDialogOpen] = useState(false)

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

  const activeSeason = useMemo(
    () => (seasons ?? []).find((season) => season.is_active) ?? seasons?.[0],
    [seasons]
  )
  const seasonId = Number(searchParams.get('ai_season')) || activeSeason?.id
  const season = seasons?.find((item) => item.id === seasonId)
  const selectedId = Number(searchParams.get('ai')) || null
  const history = useAiAnalyses(seasonId)
  const selected = useAiAnalysis(selectedId)

  // generarea trăiește în cache-ul react-query, nu în tab: se vede și după revenirea pe tab
  const running = useMutationState({
    filters: { mutationKey: CREATE_AI_ANALYSIS_KEY, status: 'pending' },
    select: (mutation) => ({
      payload: mutation.state.variables as CreateAiAnalysisPayload | undefined,
      startedAt: mutation.state.submittedAt,
    }),
  }).at(-1)
  const latestCreated = useMutationState({
    filters: { mutationKey: CREATE_AI_ANALYSIS_KEY, status: 'success' },
    select: (mutation) => mutation.state.data as AiAnalysis | undefined,
  }).at(-1)

  // o analiză tocmai generată se deschide, chiar dacă s-a terminat cât tabul era închis
  useEffect(() => {
    if (latestCreated && !openedCreated.has(latestCreated.id)) {
      openedCreated.add(latestCreated.id)
      setParams({ ai_season: String(latestCreated.season_id), ai: String(latestCreated.id) })
    }
  }, [latestCreated, setParams])

  // fără o analiză aleasă, se deschide cea mai recentă din sezon
  useEffect(() => {
    if (selectedId == null && history.data && history.data.length > 0) {
      setParams({ ai: String(history.data[0].id) })
    }
  }, [selectedId, history.data, setParams])

  const generate = (payload: CreateAiAnalysisPayload) => {
    setDialogOpen(false)
    createAnalysis.mutate(payload)
  }

  const analyses = history.data ?? []
  return (
    <Stack spacing={2.5}>
      <Stack
        className="no-print"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        useFlexGap
        sx={{ alignItems: { sm: 'center' }, flexWrap: 'wrap' }}
      >
        <TextField
          select
          size="small"
          label="Sezon"
          value={seasonId ? String(seasonId) : ''}
          onChange={(event) => setParams({ ai_season: event.target.value, ai: null })}
          sx={{ minWidth: 200 }}
        >
          {(seasons ?? []).map((item) => (
            <MenuItem key={item.id} value={String(item.id)}>
              {item.name}
              {item.is_active ? ' (activ)' : ''}
            </MenuItem>
          ))}
        </TextField>
        {analyses.length > 0 && (
          <TextField
            select
            size="small"
            label={`Analiza (${analyses.length} salvate)`}
            value={
              selectedId && analyses.some((a) => a.id === selectedId) ? String(selectedId) : ''
            }
            onChange={(event) => setParams({ ai: event.target.value })}
            sx={{
              flex: { sm: '1 1 320px' },
              minWidth: 0,
              maxWidth: { xs: '100%', sm: 520 },
              // eticheta lungă se taie pe telefon, nu lărgește pagina
              '& .MuiSelect-select': { overflow: 'hidden', textOverflow: 'ellipsis' },
            }}
          >
            {analyses.map((item) => (
              <MenuItem key={item.id} value={String(item.id)}>
                {analysisOptionLabel(item)}
              </MenuItem>
            ))}
          </TextField>
        )}
        {canGenerate && (
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            disabled={!seasons?.length || Boolean(running)}
            onClick={() => setDialogOpen(true)}
            sx={{ ml: { sm: 'auto' } }}
          >
            Analiză nouă
          </Button>
        )}
      </Stack>

      {running && <AnalysisProgress payload={running.payload} startedAt={running.startedAt} />}

      {history.isPending ? (
        <Skeleton variant="rounded" height={420} />
      ) : history.isError ? (
        <ReportError
          message="Nu am putut încărca analizele salvate."
          onRetry={() => history.refetch()}
        />
      ) : analyses.length === 0 ? (
        !running && (
          <EmptyState
            seasonName={season?.name}
            canGenerate={canGenerate}
            onNew={() => setDialogOpen(true)}
          />
        )
      ) : selectedId == null || selected.isPending ? (
        <Skeleton variant="rounded" height={420} />
      ) : selected.isError ? (
        <ReportError message="Nu am putut încărca analiza." onRetry={() => selected.refetch()} />
      ) : (
        <AnalysisView analysis={selected.data} isAdmin={isAdmin} />
      )}

      {dialogOpen && (
        <NewAnalysisDialog
          seasons={seasons ?? []}
          defaultSeasonId={seasonId}
          onClose={() => setDialogOpen(false)}
          onGenerate={generate}
        />
      )}
    </Stack>
  )
}
