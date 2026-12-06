import { AddOutlined, BuildOutlined, PlaylistAddOutlined } from '@mui/icons-material'
import { Box, Button, Stack, Typography } from '@mui/material'

type Props = {
  onCreate: () => void
  /** Planificarea mai multor lucrări dintr-un pachet (T58). */
  onCreateFromPackage: () => void
  canWrite: boolean
  /** Numărul lucrărilor pentru filtrele curente (fără status). */
  total?: number
}

export default function FieldOperationsPageHeader({
  onCreate,
  onCreateFromPackage,
  canWrite,
  total,
}: Props) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
    >
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
          <BuildOutlined sx={{ color: '#1a5c38' }} />
          <Typography sx={{ fontSize: '1.45rem', fontWeight: 700, color: '#0d1f17' }}>
            Operațiuni pe teren
          </Typography>
          {total != null && (
            <Typography
              component="span"
              sx={{ fontSize: '1.45rem', fontWeight: 400, color: 'text.secondary' }}
            >
              · {total}
            </Typography>
          )}
        </Stack>
        <Typography sx={{ color: 'text.secondary', maxWidth: 720, fontSize: '0.9rem' }}>
          Planificarea și urmărirea lucrărilor pe terenuri.
        </Typography>
      </Box>

      {canWrite && (
        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignSelf: { xs: 'stretch', sm: 'flex-start' },
            '& > *': { flex: { xs: 1, sm: 'none' } },
          }}
        >
          <Button
            variant="outlined"
            startIcon={<PlaylistAddOutlined />}
            onClick={onCreateFromPackage}
          >
            Din pachet
          </Button>
          <Button variant="contained" startIcon={<AddOutlined />} onClick={onCreate}>
            Operațiune nouă
          </Button>
        </Stack>
      )}
    </Stack>
  )
}
