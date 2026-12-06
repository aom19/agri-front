import { describe, expect, it } from 'vitest'
import { parseFieldFile } from '../parseFieldFile'

const ring = (lng: number, lat: number, d = 0.01) => [
  [lng, lat],
  [lng + d, lat],
  [lng + d, lat + d],
  [lng, lat + d],
]

// T75: parcelele se citesc în browser din GeoJSON sau KML, înainte de import.
describe('parseFieldFile', () => {
  it('citește un FeatureCollection GeoJSON: nume, cadastral, suprafață, contur', () => {
    const text = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { Denumire: 'Tarla Est', 'Nr. Cadastral': '2925501', Suprafata_ha: '20,5' },
          geometry: { type: 'Polygon', coordinates: [ring(28.2, 46.2)] },
        },
        {
          type: 'Feature',
          properties: { nume: 'Două bucăți' },
          geometry: {
            type: 'MultiPolygon',
            coordinates: [[ring(28.3, 46.3, 0.001)], [ring(28.4, 46.4, 0.02)]],
          },
        },
        {
          type: 'Feature',
          properties: { name: 'Fără contur', suprafata_mp: 25000 },
          geometry: null,
        },
        { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [28, 46] } },
      ],
    })
    const { candidates, error } = parseFieldFile('parcele.geojson', text)
    expect(error).toBeUndefined()
    expect(candidates).toHaveLength(4)

    const [east, multi, noContour, point] = candidates
    expect(east).toMatchObject({ name: 'Tarla Est', cadastralNumber: '2925501', areaHa: 20.5 })
    // inelul se închide
    expect(east.geometry?.coordinates[0]).toHaveLength(5)

    expect(multi.geometry?.coordinates[0][0]).toEqual([28.4, 46.4])
    expect(multi.notes).toContain('2 părți: s-a păstrat cea mai mare')
    expect(multi.areaHa).toBeGreaterThan(100)
    expect(multi.notes).toContain('suprafața estimată din contur')

    expect(noContour).toMatchObject({ name: 'Fără contur', geometry: null, areaHa: 2.5 })
    expect(point).toMatchObject({ name: 'Parcela 4', geometry: null })
    expect(point.notes).toContain('geometrie Point ignorată')
  })

  it('citește un KML cu ExtendedData', () => {
    const text = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
  <Placemark>
    <name>La Stejar</name>
    <ExtendedData><Data name="nr_cadastral"><value>12345</value></Data>
      <SchemaData><SimpleData name="Suprafata">3.4</SimpleData></SchemaData></ExtendedData>
    <Polygon><outerBoundaryIs><LinearRing><coordinates>
      28.2,46.2,0 28.21,46.2,0 28.21,46.21,0 28.2,46.2,0
    </coordinates></LinearRing></outerBoundaryIs></Polygon>
  </Placemark>
</Document></kml>`
    const { candidates, error } = parseFieldFile('ferma.kml', text)
    expect(error).toBeUndefined()
    expect(candidates).toEqual([
      expect.objectContaining({ name: 'La Stejar', cadastralNumber: '12345', areaHa: 3.4 }),
    ])
    expect(candidates[0].geometry?.coordinates[0]).toHaveLength(4)
  })

  it('refuză coordonatele în Stereo 70, KMZ și fișierele stricate', () => {
    const stereo = parseFieldFile(
      'stereo.geojson',
      JSON.stringify({
        type: 'FeatureCollection',
        crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::3844' } },
        features: [],
      })
    )
    expect(stereo.error).toMatch(/WGS84/)

    const meters = parseFieldFile(
      'fara-crs.geojson',
      JSON.stringify({
        type: 'Feature',
        properties: { name: 'X' },
        geometry: { type: 'Polygon', coordinates: [ring(580000, 420000, 100)] },
      })
    )
    expect(meters.candidates[0].error).toMatch(/nu sunt în grade/)

    expect(parseFieldFile('ferma.kmz', '').error).toMatch(/dezarhiveaz/)
    expect(parseFieldFile('x.json', '{nu').error).toBe('Fișierul nu este un JSON valid.')
    expect(parseFieldFile('gol.geojson', '{"type":"FeatureCollection","features":[]}').error).toBe(
      'Fișierul nu conține parcele.'
    )
  })
})
