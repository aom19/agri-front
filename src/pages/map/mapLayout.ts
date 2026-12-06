import type { SxProps, Theme } from '@mui/material'

/**
 * Harta ocupă înălțimea rămasă a ecranului (T47): bara de sus (64), spațiul paginii (2 × 24) și
 * rândul cu titlul și taburile (~64); minimum 480 px. Pe telefon, o înălțime fixă.
 */
export const MAP_HEIGHT = { xs: 380, md: 'max(480px, calc(100dvh - 176px))' }

/** Coloana din dreapta: cât harta, cu derulare proprie, ca pagina să nu se mai deruleze. */
export const SIDE_COLUMN_SX: SxProps<Theme> = {
  maxHeight: { md: MAP_HEIGHT.md },
  overflowY: { md: 'auto' },
}

export const SELECT_HINT =
  'Apasă pe un teren pentru detalii sau pe un rând ca să-i evidențiezi terenurile.'
