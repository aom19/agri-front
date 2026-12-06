import type { ReactNode } from 'react'
import { CloseOutlined } from '@mui/icons-material'
import { Link as RouterLink } from 'react-router-dom'
import { Box, Button, Card, IconButton, Stack, Typography } from '@mui/material'
import { useHasPermission } from '../../../hooks/usePermissions'

type MapSidePanelProps = {
  title?: string
  subtitle?: string
  onClose: () => void
  children?: ReactNode
  /** Terenul ales: panoul primește „Deschide terenul” (T48). */
  fieldId?: string
}

/** Panoul cu detaliile terenului ales pe hartă; fără selecție nu apare (îndrumarea e în legendă). */
export default function MapSidePanel({
  title,
  subtitle,
  onClose,
  children,
  fieldId,
}: MapSidePanelProps) {
  const canOpenField = useHasPermission('fields:read')
  if (!title) return null

  return (
    <Card component="section" aria-label={`Detalii ${title}`} sx={{ p: 2.5 }}>
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}
      >
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '1.05rem' }}>{title}</Typography>
          {subtitle && (
            <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>{subtitle}</Typography>
          )}
        </Box>
        <IconButton size="small" aria-label="Închide detaliile" onClick={onClose}>
          <CloseOutlined fontSize="small" />
        </IconButton>
      </Stack>
      {children}
      {fieldId && canOpenField && (
        <Button
          component={RouterLink}
          to={`/fields/${fieldId}`}
          variant="outlined"
          size="small"
          fullWidth
          sx={{ mt: 2 }}
        >
          Deschide terenul
        </Button>
      )}
    </Card>
  )
}

/** Un rând etichetă – valoare din panou. */
export function PanelRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', py: 0.5 }}>
      <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>{label}</Typography>
      <Typography component="div" sx={{ fontSize: '0.85rem', fontWeight: 600, textAlign: 'right' }}>
        {value}
      </Typography>
    </Stack>
  )
}
