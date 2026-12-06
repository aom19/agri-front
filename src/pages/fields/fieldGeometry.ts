import type { LatLngTuple } from 'leaflet'
import type { GeoJSONPolygon } from '../../api/fields.api'

/** Punctele conturului ([lat, lng]), fără punctul de închidere; fără contur, nimic. */
export function geoJSONToPoints(geometry: GeoJSONPolygon | null | undefined): LatLngTuple[] {
  const outerRing = geometry?.coordinates[0] ?? []
  if (outerRing.length === 0) return []

  const withoutClosure = [...outerRing]
  if (outerRing.length > 1) {
    const first = outerRing[0]
    const last = outerRing[outerRing.length - 1]
    if (first[0] === last[0] && first[1] === last[1]) {
      withoutClosure.pop()
    }
  }

  return withoutClosure.map((coordinate) => [coordinate[1], coordinate[0]])
}

/** Poligonul GeoJSON ([lng, lat], închis) din punctele conturului. */
export function pointsToGeoJSON(points: LatLngTuple[]): GeoJSONPolygon {
  const ring = points.map((point) => [point[1], point[0]])
  if (ring.length > 0) {
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]])
    }
  }

  return {
    type: 'Polygon',
    coordinates: [ring],
  }
}

/** Suprafața aproximativă a conturului, în hectare (pe sferă). */
export function estimateAreaHa(points: LatLngTuple[]): number {
  if (points.length < 3) return 0

  const earthRadius = 6378137
  const radians = Math.PI / 180
  let area = 0

  for (let i = 0; i < points.length; i += 1) {
    const p1 = points[i]
    const p2 = points[(i + 1) % points.length]
    area += (p2[1] - p1[1]) * radians * (2 + Math.sin(p1[0] * radians) + Math.sin(p2[0] * radians))
  }

  const areaM2 = Math.abs((area * earthRadius * earthRadius) / 2)
  return areaM2 / 10000
}
