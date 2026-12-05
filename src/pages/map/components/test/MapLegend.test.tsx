import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MapLegend, { type MapLegendItem } from '../MapLegend'

// T57: lucrările de pe hartă, sub titlul grupei lor
const items: MapLegendItem[] = [
  { key: 'plowing', color: '#5D4037', label: 'Arat', count: 3, group: 'Pregătire sol' },
  { key: 'mowing', color: '#FDD835', label: 'Cosit', count: 1, group: 'Recoltare' },
  { key: 'baling', color: '#E65100', label: 'Balotat', count: 2, group: 'Recoltare' },
  { key: 'none', color: '#ccc', label: 'Fără lucrări', count: 4, group: 'Fără etapă' },
]

describe('MapLegend', () => {
  it('pune un singur titlu deasupra lucrărilor din aceeași grupă', () => {
    render(<MapLegend title="Etapa terenurilor" items={items} onToggle={() => {}} />)
    const legend = screen.getByRole('region', { name: 'Etapa terenurilor' })
    expect(
      within(legend)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual(['Pregătire sol', 'Recoltare', 'Fără etapă'])
    // cositul și balotatul sunt rânduri separate
    expect(within(legend).getByRole('button', { name: /Cosit/ })).toHaveTextContent('1 teren')
    expect(within(legend).getByRole('button', { name: /Balotat/ })).toHaveTextContent('2 terenuri')
  })

  it('fără grupe, nu apar titluri; clicul alege rândul', async () => {
    const onToggle = vi.fn()
    render(
      <MapLegend
        title="Culturi"
        items={items.map((item) => ({ ...item, group: undefined }))}
        onToggle={onToggle}
      />
    )
    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: /Balotat/ }))
    expect(onToggle).toHaveBeenCalledWith('baling')
  })
})
