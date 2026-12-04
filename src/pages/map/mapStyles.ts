import type { PathOptions } from 'leaflet'
import type { MapCropProperties, MapWorkProperties } from '../../api/map.api'

// Doar prezentarea: culorile culturilor și ale etapelor (tipurilor de operațiune) vin din backend.

export const NO_CROP_COLOR = '#9E9E9E'

export const FIELD_WORK_STATUS_LABEL: Record<string, string> = {
  planned: 'Planificată',
  in_progress: 'În lucru',
  completed: 'Finalizată',
  canceled: 'Anulată',
}

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>'"]/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] ??
      character
  )
}

/** Aceeași nuanță, mai închisă: conturul terenului. */
export function darken(hex: string, amount = 0.35) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!match) return hex
  const value = parseInt(match[1], 16)
  const channel = (shift: number) =>
    Math.round(((value >> shift) & 0xff) * (1 - amount))
      .toString(16)
      .padStart(2, '0')
  return `#${channel(16)}${channel(8)}${channel(0)}`
}

export const SELECTED_PARCEL_STYLE: PathOptions = { color: '#0d1f17', weight: 4 }

export function cropStyle(properties: MapCropProperties, selected: boolean): PathOptions {
  const fill = properties.color ?? NO_CROP_COLOR
  return {
    fillColor: fill,
    fillOpacity: properties.color ? 0.6 : 0.35,
    color: darken(fill),
    weight: 2,
    ...(selected ? SELECTED_PARCEL_STYLE : {}),
  }
}

export function workStyle(properties: MapWorkProperties, selected: boolean): PathOptions {
  const fill = properties.stage_color ?? NO_CROP_COLOR
  const inProgress = properties.stage_status === 'in_progress'
  return {
    fillColor: fill,
    fillOpacity: properties.stage_color ? 0.6 : 0.35,
    color: darken(fill),
    // lucrarea în desfășurare iese în evidență printr-un contur gros, întrerupt
    weight: inProgress ? 4 : 2,
    dashArray: inProgress ? '8 5' : undefined,
    ...(selected ? SELECTED_PARCEL_STYLE : {}),
  }
}

/**
 * Evidențierea din legendă: terenurile rândului ales ies în față, celelalte se estompează.
 * Fără rând ales (`highlightKey` null), stilul rămâne neschimbat.
 */
export function withHighlight(
  style: PathOptions,
  key: string,
  highlightKey: string | null
): PathOptions {
  if (highlightKey == null) return style
  if (key === highlightKey) {
    return { ...style, fillOpacity: 0.85, weight: (style.weight ?? 2) + 1 }
  }
  return { ...style, fillOpacity: 0.08, opacity: 0.25, weight: 1, dashArray: undefined }
}

/** Cheia unui teren în legenda culturilor / etapelor; `none` = fără cultură / fără lucrări. */
export const cropKey = (properties: MapCropProperties) =>
  properties.crop_id == null ? 'none' : String(properties.crop_id)

export const stageKey = (properties: MapWorkProperties) => properties.stage ?? 'none'
