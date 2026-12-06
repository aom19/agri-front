import { useState, type ReactNode } from 'react'
import {
  Box,
  Button,
  Card,
  CardActionArea,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  AutoAwesomeOutlined,
  CompareArrowsOutlined,
  GridViewOutlined,
  LocalGasStationOutlined,
} from '@mui/icons-material'
import type {
  AiAnalysisTier,
  AiAnalysisType,
  CreateAiAnalysisPayload,
} from '../../../../api/aiAnalysis.api'
import type { Season } from '../../../../api/crops.api'
import { ANALYSIS_TYPES, TIERS } from './aiAnalysis.helpers'

const TYPE_ICONS: Record<AiAnalysisType, ReactNode> = {
  optimizare_consumuri: <LocalGasStationOutlined />,
  comparatie_sezoane: <CompareArrowsOutlined />,
  comparatie_parcele: <GridViewOutlined />,
}

function ChoiceCard({
  selected,
  onClick,
  icon,
  title,
  note,
  description,
}: {
  selected: boolean
  onClick: () => void
  icon?: ReactNode
  title: string
  note?: string
  description: string
}) {
  return (
    <Card
      variant="outlined"
      sx={{
        flex: 1,
        minWidth: 0,
        borderWidth: 2,
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'rgba(45,134,83,0.06)' : 'background.paper',
      }}
    >
      <CardActionArea
        onClick={onClick}
        aria-pressed={selected}
        sx={{ p: 2, height: '100%', display: 'block' }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
          {icon && (
            <Box sx={{ color: selected ? 'primary.main' : 'text.secondary', display: 'flex' }}>
              {icon}
            </Box>
          )}
          <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>{title}</Typography>
          {note && (
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', ml: 'auto !important' }}>
              {note}
            </Typography>
          )}
        </Stack>
        <Typography sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>{description}</Typography>
      </CardActionArea>
    </Card>
  )
}

type Props = {
  seasons: Season[]
  defaultSeasonId: number | undefined
  onClose: () => void
  onGenerate: (payload: CreateAiAnalysisPayload) => void
}

/**
 * „Analiză nouă” (T65): sezonul, tipul și nivelul, cu costul în lei pe buton. Cu alegerile
 * implicite, o analiză pornește din două click-uri.
 */
export default function NewAnalysisDialog({
  seasons,
  defaultSeasonId,
  onClose,
  onGenerate,
}: Props) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const [seasonId, setSeasonId] = useState(defaultSeasonId)
  const [analysisType, setAnalysisType] = useState<AiAnalysisType>('optimizare_consumuri')
  const [tier, setTier] = useState<AiAnalysisTier>('standard')
  const tierInfo = TIERS.find((item) => item.value === tier) ?? TIERS[0]

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen}>
      <DialogTitle>Analiză nouă</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField
            select
            size="small"
            label="Sezon"
            value={seasonId ? String(seasonId) : ''}
            onChange={(event) => setSeasonId(Number(event.target.value))}
            sx={{ maxWidth: 320 }}
          >
            {seasons.map((season) => (
              <MenuItem key={season.id} value={String(season.id)}>
                {season.name}
                {season.is_active ? ' (activ)' : ''}
              </MenuItem>
            ))}
          </TextField>

          <Box role="group" aria-label="Tipul analizei">
            <Typography sx={{ fontWeight: 600, fontSize: '0.9rem', mb: 1 }}>Ce analizăm</Typography>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              {ANALYSIS_TYPES.map((item) => (
                <ChoiceCard
                  key={item.value}
                  selected={analysisType === item.value}
                  onClick={() => setAnalysisType(item.value)}
                  icon={TYPE_ICONS[item.value]}
                  title={item.label}
                  description={item.description}
                />
              ))}
            </Stack>
          </Box>

          <Box role="group" aria-label="Nivelul raportului">
            <Typography sx={{ fontWeight: 600, fontSize: '0.9rem', mb: 1 }}>Nivel</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              {TIERS.map((item) => (
                <ChoiceCard
                  key={item.value}
                  selected={tier === item.value}
                  onClick={() => setTier(item.value)}
                  title={item.label}
                  note={item.cost}
                  description={item.description}
                />
              ))}
            </Stack>
          </Box>

          <Typography sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>
            Durează până la 2 minute. Poți schimba tabul între timp: analiza se salvează și o poți
            redeschide oricând, gratuit.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">
          Anulează
        </Button>
        <Button
          variant="contained"
          startIcon={<AutoAwesomeOutlined />}
          disabled={!seasonId}
          onClick={() =>
            seasonId && onGenerate({ season_id: seasonId, analysis_type: analysisType, tier })
          }
        >
          Generează · {tierInfo.cost}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
