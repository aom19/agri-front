import { useLayoutEffect, useRef, useState } from 'react'
import { Table, type TableProps } from '@mui/material'
import type { Theme } from '@mui/material/styles'
import type { SystemStyleObject } from '@mui/system'
import { cardsMedia, screenOnly } from './responsiveTable.helpers'

/** Coloana de acțiuni (butoanele de la final) e recunoscută după eticheta din antet. */
const ACTIONS_LABELS = new Set(['', 'actiuni'])

/** „Acțiuni”, „Actiuni” sau „ACȚIUNI” sunt aceeași etichetă. */
function isActionsLabel(label: string) {
  const plain = label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return ACTIONS_LABELS.has(plain)
}

function readHeaderLabels(table: HTMLTableElement | null): string[] {
  const cells = table?.querySelectorAll<HTMLTableCellElement>('thead tr:first-of-type > th')
  return Array.from(cells ?? [], (cell) => cell.textContent?.trim() ?? '')
}

function cssString(value: string) {
  return `"${value.replace(/["\\]/g, '\\$&')}"`
}

type ResponsiveTableProps = TableProps & {
  /**
   * Până la ce lățime rândurile sunt carduri: `sm` (implicit) doar pe telefon; `md` și pe tabletă;
   * `lg` și într-o fereastră medie, unde meniul lateral ia din lățime (T144). Peste telefon,
   * cardurile stau pe două coloane. Pentru tabelele late, care altfel n-ar încăpea.
   */
  cardsBelow?: 'sm' | 'md' | 'lg'
}

/**
 * Un tabel MUI care, pe telefon, își arată fiecare rând ca un card: prima coloană e titlul,
 * celelalte apar ca „etichetă: valoare”, cu eticheta luată din antetul tabelului, iar coloana
 * de acțiuni rămâne jos, la dreapta. Pe ecrane mai late e un tabel obișnuit.
 *
 * Se folosește exact ca `Table`; antetul trebuie să aibă câte o celulă pentru fiecare coloană.
 */
export default function ResponsiveTable({
  sx,
  children,
  cardsBelow = 'sm',
  ...props
}: ResponsiveTableProps) {
  const ref = useRef<HTMLTableElement>(null)
  const [labels, setLabels] = useState<string[]>([])

  // Etichetele se citesc din antet după fiecare randare; starea se schimbă doar când diferă.
  useLayoutEffect(() => {
    const next = readHeaderLabels(ref.current)
    setLabels((current) => (current.join('\u0000') === next.join('\u0000') ? current : next))
  })

  const columnRules = Object.fromEntries(
    labels.flatMap((label, index): [string, SystemStyleObject<Theme>][] => {
      const selector = `& tbody td:nth-of-type(${index + 1})`
      if (index === 0) return []
      if (isActionsLabel(label)) {
        return [[selector, { justifyContent: 'flex-end', pt: 1, '&::before': { display: 'none' } }]]
      }
      return [[`${selector}::before`, { content: cssString(label) }]]
    })
  )

  return (
    <Table
      ref={ref}
      {...props}
      sx={[
        (theme: Theme) => ({
          [cardsMedia(theme, cardsBelow)]: {
            // tabelul are exact lățimea ecranului: conținutul lat nu mai împinge valorile în afară
            '&, & tbody, & thead': { display: 'block', width: '100%' },
            // antetul dispare, în afară de celulele cu butoane (filtre, sortare), care rămân sus,
            // una lângă alta pe același rând
            '& thead tr': {
              display: 'flex',
              flexWrap: 'wrap',
              columnGap: 2,
              px: 2,
              borderBottom: `1px solid ${theme.palette.divider}`,
              '&:not(:has(th button, th [role="button"]))': { display: 'none' },
            },
            '& thead th': { display: 'none' },
            '& thead th:has(button, [role="button"])': {
              display: 'block',
              flex: '0 0 auto',
              width: 'auto',
              '& .MuiTypography-root': { fontSize: '0.9rem' },
              p: 0,
              py: 1,
              border: 0,
            },
            '& tbody td > *': { minWidth: 0, maxWidth: '100%' },
            '& tbody tr': {
              display: 'block',
              px: 2,
              py: 1.5,
              borderBottom: `1px solid ${theme.palette.divider}`,
            },
            '& tbody td': {
              display: 'flex',
              // MUI întoarce rândul la celulele align="right"; în card eticheta rămâne în stânga
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
              minWidth: 0,
              p: 0,
              py: 0.4,
              border: 0,
              textAlign: 'right',
              fontSize: '0.85rem',
              '&::before': {
                flexShrink: 0,
                color: 'text.secondary',
                fontSize: '0.75rem',
                textAlign: 'left',
              },
            },
            // prima coloană e titlul cardului
            '& tbody td:first-of-type': {
              // etichetele de lângă titlu coboară pe rândul următor în loc să fie tăiate
              flexWrap: 'wrap',
              rowGap: 0.5,
              justifyContent: 'flex-start',
              textAlign: 'left',
              fontWeight: 600,
              fontSize: '0.95rem',
              pb: 0.75,
            },
            // rândurile cu o singură celulă (listă goală, încărcare) rămân centrate
            '& tbody td[colspan]': {
              justifyContent: 'center',
              textAlign: 'center',
              fontWeight: 400,
              '&::before': { display: 'none' },
            },
            ...columnRules,
          },
          // pe tabletă, cardurile tabelelor late stau câte două pe rând
          ...(cardsBelow !== 'sm' && {
            [screenOnly(theme.breakpoints.between('sm', cardsBelow))]: {
              '& tbody': {
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 1.5,
                p: 1.5,
              },
              '& tbody tr': {
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 2,
              },
              '& tbody tr:has(td[colspan])': { gridColumn: '1 / -1', border: 0 },
            },
          }),
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Table>
  )
}
