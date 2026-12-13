import type { Theme } from '@mui/material/styles'

/** Un media query de breakpoint aplicat doar pe ecran, nu și la tipărire. */
export function screenOnly(query: string) {
  return query.replace('@media', '@media screen and')
}

/**
 * Media query-ul în care rândurile unui `ResponsiveTable` devin carduri. Doar pe ecran: la
 * tipărire (A4 e mai îngust decât o tabletă) tabelul rămâne tabel.
 */
export function cardsMedia(theme: Theme, below: 'sm' | 'md' | 'lg') {
  return screenOnly(theme.breakpoints.down(below))
}
