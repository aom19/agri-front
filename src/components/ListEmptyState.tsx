import { Button, Stack } from '@mui/material'
import { RestartAltOutlined } from '@mui/icons-material'

type ListEmptyStateProps = {
  /** Mesajul când lista chiar e goală, fără căutare și fără filtre. */
  emptyText: string
  /** Mesajul când căutarea sau filtrele nu găsesc nimic. */
  noMatchText?: string
  /** Golește căutarea și filtrele; se dă doar cât timp e activă o căutare sau un filtru. */
  onReset?: () => void
}

/**
 * Textul unei liste fără rânduri (T109): „nu există încă” doar când lista chiar e goală; cu o
 * căutare sau un filtru activ spune că nimic nu corespunde și oferă resetarea.
 */
export default function ListEmptyState({
  emptyText,
  noMatchText = 'Nimic nu corespunde căutării sau filtrelor.',
  onReset,
}: ListEmptyStateProps) {
  if (!onReset) return <>{emptyText}</>
  return (
    <Stack spacing={1} sx={{ alignItems: 'center' }}>
      <span>{noMatchText}</span>
      <Button size="small" startIcon={<RestartAltOutlined />} onClick={onReset}>
        Resetează căutarea
      </Button>
    </Stack>
  )
}
