import type { LatLngTuple } from 'leaflet'
import type { GeoJSONPolygon } from '../../../api/fields.api'
import { estimateAreaHa, geoJSONToPoints } from '../fieldGeometry'

/** Un teren citit din fișier, gata de previzualizat și de corectat înainte de import (T75). */
export type ImportCandidate = {
  key: number
  name: string
  cadastralNumber: string
  /** Din fișier sau, în lipsă, estimată din contur. */
  areaHa: number | null
  geometry: GeoJSONPolygon | null
  /** Observații: ce s-a completat sau ignorat la citire. */
  notes: string[]
  /** Problemă care oprește importul terenului (ex. coordonate în alt sistem). */
  error?: string
}

export type ParsedFieldFile = { candidates: ImportCandidate[]; error?: string }

type Ring = number[][]
type Properties = Record<string, unknown>

const NAME_KEYS = [
  'name',
  'nume',
  'denumire',
  'title',
  'label',
  'parcela',
  'tarla',
  'denumireparcela',
]
const CADASTRAL_KEYS = [
  'cadastralnumber',
  'nrcadastral',
  'numarcadastral',
  'nrcad',
  'cadastral',
  'cad',
  'ncad',
  'nrtopo',
]
const AREA_HA_KEYS = ['areaha', 'suprafataha', 'suprafata', 'supha', 'sup', 'ha', 'area', 'arieha']
const AREA_M2_KEYS = ['suprafatamp', 'suprafatam2', 'aream2', 'areamp', 'supmp']

/** „Nr. Cadastral”, „NR_CADASTRAL”, „nrCadastral” sunt aceeași cheie. */
const normalizeKey = (key: string) =>
  key
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

function pick(properties: Properties, keys: string[]): string | undefined {
  const byKey = new Map(Object.entries(properties).map(([k, v]) => [normalizeKey(k), v]))
  for (const key of keys) {
    const value = byKey.get(key)
    if (value != null && String(value).trim() !== '') return String(value).trim()
  }
  return undefined
}

function parseNumber(value: string | undefined): number | null {
  if (value == null) return null
  const parsed = Number(value.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function areaFromProperties(properties: Properties): number | null {
  const hectares = parseNumber(pick(properties, AREA_HA_KEYS))
  if (hectares != null) return hectares
  const squareMeters = parseNumber(pick(properties, AREA_M2_KEYS))
  return squareMeters == null ? null : squareMeters / 10000
}

const inDegrees = (ring: Ring) =>
  ring.every(
    ([lng, lat]) =>
      Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90
  )

/** Inelul exterior, doar [lng, lat], închis; null dacă are mai puțin de 3 puncte distincte. */
function closeRing(ring: Ring): Ring | null {
  const points = ring.map(([lng, lat]) => [Number(lng), Number(lat)])
  if (points.length === 0) return null
  const first = points[0]
  const last = points[points.length - 1]
  if (first[0] !== last[0] || first[1] !== last[1]) points.push([first[0], first[1]])
  return points.length >= 4 ? points : null
}

const ringArea = (ring: Ring) => estimateAreaHa(ring.slice(0, -1).map(([lng, lat]) => [lat, lng]))

type GeometryResult = { geometry: GeoJSONPolygon | null; notes: string[]; error?: string }

/** Din inelele exterioare ale tuturor părților: păstrează cea mai mare (terenul are un contur). */
function fromOuterRings(rings: Ring[]): GeometryResult {
  const closed = rings.map(closeRing).filter((ring): ring is Ring => ring != null)
  if (closed.length === 0) {
    return { geometry: null, notes: ['conturul are prea puține puncte: importat fără contur'] }
  }
  if (!closed.every(inDegrees)) {
    return {
      geometry: null,
      notes: [],
      error:
        'Coordonatele nu sunt în grade (WGS84). Exportă fișierul în EPSG:4326, nu în Stereo 70.',
    }
  }
  const notes: string[] = []
  let ring = closed[0]
  if (closed.length > 1) {
    ring = closed.reduce((best, current) => (ringArea(current) > ringArea(best) ? current : best))
    notes.push(`${closed.length} părți: s-a păstrat cea mai mare`)
  }
  return { geometry: { type: 'Polygon', coordinates: [ring] }, notes }
}

function candidate(
  index: number,
  properties: Properties,
  fallbackName: string | undefined,
  result: GeometryResult
): ImportCandidate {
  const notes = [...result.notes]
  let name = pick(properties, NAME_KEYS) ?? fallbackName?.trim()
  if (!name) {
    name = `Parcela ${index + 1}`
    notes.push('fără nume în fișier')
  }
  let areaHa = areaFromProperties(properties)
  if (areaHa == null && result.geometry) {
    const points: LatLngTuple[] = geoJSONToPoints(result.geometry)
    areaHa = Math.round(estimateAreaHa(points) * 100) / 100
    notes.push('suprafața estimată din contur')
  }
  if (!result.geometry && !result.error) notes.push('fără contur: îl desenezi mai târziu')
  return {
    key: index,
    name,
    cadastralNumber: pick(properties, CADASTRAL_KEYS) ?? '',
    areaHa,
    geometry: result.geometry,
    notes,
    error: result.error,
  }
}

// ─── GeoJSON ─────────────────────────────────────────────────────────────────

type GeoJSONGeometry = { type: string; coordinates?: unknown; geometries?: GeoJSONGeometry[] }
type GeoJSONFeature = { type: 'Feature'; geometry: GeoJSONGeometry | null; properties?: Properties }

function geoJSONOuterRings(geometry: GeoJSONGeometry | null): Ring[] | string {
  if (!geometry) return []
  switch (geometry.type) {
    case 'Polygon':
      return [(geometry.coordinates as Ring[])[0] ?? []]
    case 'MultiPolygon':
      return (geometry.coordinates as Ring[][]).map((polygon) => polygon[0] ?? [])
    case 'GeometryCollection': {
      const rings: Ring[] = []
      for (const part of geometry.geometries ?? []) {
        const partRings = geoJSONOuterRings(part)
        if (Array.isArray(partRings)) rings.push(...partRings)
      }
      return rings
    }
    default:
      return geometry.type
  }
}

const PROJECTED_CRS = /3844|31700|4026|stereo|moldref/i

function parseGeoJSON(text: string): ParsedFieldFile {
  let data: { type?: string; features?: GeoJSONFeature[]; crs?: { properties?: { name?: string } } }
  try {
    data = JSON.parse(text)
  } catch {
    return { candidates: [], error: 'Fișierul nu este un JSON valid.' }
  }
  const crsName = data.crs?.properties?.name ?? ''
  if (PROJECTED_CRS.test(crsName)) {
    return {
      candidates: [],
      error: `Fișierul e în sistemul ${crsName}. Exportă-l în WGS84 (EPSG:4326), cu coordonate în grade.`,
    }
  }
  let features: GeoJSONFeature[]
  if (data.type === 'FeatureCollection') features = data.features ?? []
  else if (data.type === 'Feature') features = [data as unknown as GeoJSONFeature]
  else if (data.type) features = [{ type: 'Feature', geometry: data as GeoJSONGeometry }]
  else return { candidates: [], error: 'Fișierul nu este GeoJSON (lipsește „type”).' }

  return {
    candidates: features.map((feature, index) => {
      const rings = geoJSONOuterRings(feature.geometry)
      const result: GeometryResult =
        typeof rings === 'string'
          ? { geometry: null, notes: [`geometrie ${rings} ignorată`] }
          : rings.length === 0
            ? { geometry: null, notes: [] }
            : fromOuterRings(rings)
      return candidate(index, feature.properties ?? {}, undefined, result)
    }),
  }
}

// ─── KML ─────────────────────────────────────────────────────────────────────

const children = (element: Element, name: string) => Array.from(element.getElementsByTagName(name))

function kmlCoordinates(text: string): Ring {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tuple) => tuple.split(',').map(Number))
    .filter((point) => point.length >= 2)
}

function kmlProperties(placemark: Element): Properties {
  const properties: Properties = {}
  for (const data of children(placemark, 'Data')) {
    const key = data.getAttribute('name')
    const value = children(data, 'value')[0]?.textContent
    if (key && value != null) properties[key] = value
  }
  for (const data of children(placemark, 'SimpleData')) {
    const key = data.getAttribute('name')
    if (key) properties[key] = data.textContent ?? ''
  }
  return properties
}

function parseKML(text: string): ParsedFieldFile {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    return { candidates: [], error: 'Fișierul nu este un KML valid.' }
  }
  const placemarks = Array.from(doc.getElementsByTagName('Placemark'))
  return {
    candidates: placemarks.map((placemark, index) => {
      const nameElement = Array.from(placemark.children).find((child) => child.localName === 'name')
      const rings = children(placemark, 'Polygon').map((polygon) => {
        const outer = children(polygon, 'outerBoundaryIs')[0] ?? polygon
        return kmlCoordinates(children(outer, 'coordinates')[0]?.textContent ?? '')
      })
      const other = ['Point', 'LineString'].find((tag) => children(placemark, tag).length > 0)
      const result: GeometryResult =
        rings.length > 0
          ? fromOuterRings(rings)
          : { geometry: null, notes: other ? [`geometrie ${other} ignorată`] : [] }
      return candidate(
        index,
        kmlProperties(placemark),
        nameElement?.textContent ?? undefined,
        result
      )
    }),
  }
}

/** Citește terenurile dintr-un fișier GeoJSON sau KML (după extensie, apoi după conținut). */
export function parseFieldFile(fileName: string, text: string): ParsedFieldFile {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.kmz')) {
    return {
      candidates: [],
      error: 'KMZ e o arhivă: dezarhiveaz-o și alege fișierul .kml din ea (de obicei doc.kml).',
    }
  }
  const parsed =
    lower.endsWith('.kml') || text.trimStart().startsWith('<') ? parseKML(text) : parseGeoJSON(text)
  if (!parsed.error && parsed.candidates.length === 0) {
    return { candidates: [], error: 'Fișierul nu conține parcele.' }
  }
  return parsed
}
