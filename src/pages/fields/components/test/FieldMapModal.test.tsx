import { describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import FieldMapModal from '../FieldMapModal'
import type ParcelMap from '../../../map/components/ParcelMap'
import type { ParcelProperties } from '../../../map/components/ParcelMap'

type ParcelMapProps = ComponentProps<typeof ParcelMap<ParcelProperties>>

// Leaflet nu se desenează în jsdom: harta e înlocuită și îi notăm ce primește.
const parcelMap = vi.hoisted(() => ({ props: null as ParcelMapProps | null }))
vi.mock('../../../map/components/ParcelMap', () => ({
  default: (props: ParcelMapProps) => {
    parcelMap.props = props
    return <div data-testid="parcel-map" />
  },
}))

const square = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [28.2, 46.2],
      [28.21, 46.2],
      [28.21, 46.21],
      [28.2, 46.2],
    ],
  ],
}

const fields = [
  { id: 'a', name: 'Plopi <b>Sud</b>', geometry: square },
  { id: 'b', name: 'Fără contur', geometry: { type: 'Polygon' as const, coordinates: [[]] } },
  { id: 'c', name: 'Lipsă geometrie', geometry: null },
]

describe('FieldMapModal', () => {
  it('pune pe hartă doar terenurile cu contur, cu numele la hover, fără etichete pe hartă', () => {
    render(<FieldMapModal open fields={fields} onClose={() => {}} />)

    const props = parcelMap.props!
    expect(props.features.map((f) => f.properties)).toEqual([
      { field_id: 'a', name: 'Plopi <b>Sud</b>' },
    ])
    // numele merge în tooltip ca text (ParcelMap îl escapează), nu într-o pastilă construită în HTML
    expect(props.getTooltip(props.features[0].properties)).toEqual({
      title: 'Plopi <b>Sud</b>',
      lines: [],
    })
    expect(document.querySelector('.field-label-marker')).toBeNull()
  })

  it('clic pe teren îl selectează: contur evidențiat și numele sub hartă', () => {
    render(<FieldMapModal open fields={fields} onClose={() => {}} />)
    const properties = parcelMap.props!.features[0].properties
    expect(parcelMap.props!.selectedId).toBeNull()

    act(() => parcelMap.props!.onSelect(properties))

    expect(parcelMap.props!.selectedId).toBe('a')
    expect(screen.getByText('Teren selectat: Plopi <b>Sud</b>')).toBeInTheDocument()
    const normal = parcelMap.props!.getStyle(properties, false)
    const selected = parcelMap.props!.getStyle(properties, true)
    expect(selected.weight).toBeGreaterThan(normal.weight!)
  })

  it('fără terenuri cu contur spune că nu există terenuri', () => {
    render(<FieldMapModal open fields={[fields[2]]} onClose={() => {}} />)
    expect(screen.getByText('Nu există terenuri adăugate încă.')).toBeInTheDocument()
  })
})
