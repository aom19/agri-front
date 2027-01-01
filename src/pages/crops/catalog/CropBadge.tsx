import { GrassOutlined, LocalFloristOutlined, SpaOutlined, YardOutlined } from '@mui/icons-material'
import { Box } from '@mui/material'
import type { Crop } from '../../../api/crops.api'

const CATEGORY_ICON: Record<string, typeof GrassOutlined> = {
  cereale: GrassOutlined,
  oleaginoase: LocalFloristOutlined,
  leguminoase: SpaOutlined,
  furaje: YardOutlined,
}

/** Semnul culturii: culoarea ei de pe hartă, cu pictograma categoriei. */
export default function CropBadge({ crop, size = 40 }: { crop: Crop; size?: number }) {
  const Icon = CATEGORY_ICON[crop.category.trim().toLowerCase()] ?? GrassOutlined
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: 1.25,
        display: 'grid',
        placeItems: 'center',
        bgcolor: crop.color,
        color: '#0d1f17',
      }}
    >
      <Icon sx={{ fontSize: size * 0.55 }} />
    </Box>
  )
}
