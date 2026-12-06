import { AddOutlined, MapOutlined, UploadFileOutlined } from '@mui/icons-material'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'

type FieldsPageHeaderProps = {
  totalResults: number
  totalFilteredArea: number
  activeFilterCount: number
  onOpenMap: () => void
  onCreate: () => void
  /** Import din GeoJSON/KML (T75); lipsă = fără buton. */
  onImport?: () => void
}

export default function FieldsPageHeader({
  totalResults,
  totalFilteredArea,
  activeFilterCount,
  onOpenMap,
  onCreate,
  onImport,
}: FieldsPageHeaderProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      sx={{ justifyContent: 'space-between', mb: 2, gap: 1.5 }}
    >
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Terenuri
        </Typography>
        <Typography variant="body2" color="text.secondary">
          CRUD complet cu desenare poligon direct pe hartă (Leaflet).
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ mt: 1, alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Chip label={`${totalResults} rezultate`} size="small" />
          <Chip
            label={`${totalFilteredArea.toFixed(2)} ha total`}
            size="small"
            variant="outlined"
          />
          {activeFilterCount > 0 && (
            <Chip label={`${activeFilterCount} filtre active`} size="small" color="primary" />
          )}
        </Stack>
      </Box>
      {/* pe telefon, butoanele împart rândul de sub titlu */}
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{
          alignItems: 'center',
          flexWrap: 'wrap',
          '& > *': { flex: { xs: '1 1 auto', sm: '0 0 auto' } },
        }}
      >
        <Button variant="outlined" startIcon={<MapOutlined />} onClick={onOpenMap}>
          Vezi toate terenurile
        </Button>
        {onImport && (
          <Button variant="outlined" startIcon={<UploadFileOutlined />} onClick={onImport}>
            Importă
          </Button>
        )}
        <Button variant="contained" startIcon={<AddOutlined />} onClick={onCreate}>
          Teren nou
        </Button>
      </Stack>
    </Stack>
  )
}
