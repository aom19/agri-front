import { latLng, latLngBounds, type LatLngBounds } from 'leaflet'

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Un teren mai departe de atât (sau de 5 ori distanța obișnuită) nu ține de grupul fermei. */
const MIN_GROUP_RADIUS_M = 20_000

/**
 * Cadrul grupului principal de terenuri (T47): un teren pus din greșeală la sute de km nu mai
 * deschide harta la nivel de țară. `all` cuprinde toate terenurile, `outside` câte au rămas afară.
 */
export function mainGroupBounds(parcels: LatLngBounds[]): {
  main: LatLngBounds | null
  all: LatLngBounds | null
  outside: number
} {
  const valid = parcels.filter((bounds) => bounds.isValid())
  if (valid.length === 0) return { main: null, all: null, outside: 0 }
  const all = latLngBounds([])
  valid.forEach((bounds) => all.extend(bounds))

  const centers = valid.map((bounds) => bounds.getCenter())
  const middle = latLng(median(centers.map((c) => c.lat)), median(centers.map((c) => c.lng)))
  const distances = centers.map((center) => center.distanceTo(middle))
  const radius = Math.max(MIN_GROUP_RADIUS_M, 5 * median(distances))

  const main = latLngBounds([])
  valid.forEach((bounds, index) => {
    if (distances[index] <= radius) main.extend(bounds)
  })
  const outside = distances.filter((distance) => distance > radius).length
  return { main: main.isValid() ? main : all, all, outside }
}
