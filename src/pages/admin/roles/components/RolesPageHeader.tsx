import { AddOutlined } from '@mui/icons-material'
import { Box, Button, Stack, Typography } from '@mui/material'

type RolesPageHeaderProps = {
  canWrite: boolean
  onCreate: () => void
}

export default function RolesPageHeader({ canWrite, onCreate }: RolesPageHeaderProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      sx={{ mb: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
    >
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Roluri
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Un rol spune ce poate face un cont și ce date vede. Rolul unui cont se schimbă din pagina
          Utilizatori.
        </Typography>
      </Box>
      {canWrite && (
        <Button
          variant="contained"
          startIcon={<AddOutlined />}
          onClick={onCreate}
          sx={{ flexShrink: 0 }}
        >
          Rol nou
        </Button>
      )}
    </Stack>
  )
}
