import { describe, expect, it } from 'vitest'
import type { CurrentWeather } from '../../../api/weather.api'
import { LAYER_LEGEND } from '../constants/weather.constants'
import { getFieldLayerColor } from '../weather.helpers'

const weather = (values: Partial<CurrentWeather>) => values as CurrentWeather

describe('getFieldLayerColor', () => {
  // câte o valoare din fiecare interval al legendei, în ordinea din legendă
  const samples = {
    temperature: [2, 12, 20, 31].map((t) => weather({ temperature_c: t })),
    humidity: [20, 50, 85].map((h) => weather({ humidity_percent: h })),
    precipitation: [0, 0.5, 2, 6].map((p) => weather({ precipitation_mm: p })),
  } as const

  it.each(Object.entries(samples))(
    'pe stratul %s, terenul are culoarea intervalului lui din legendă',
    (layer, values) => {
      const legendColors = LAYER_LEGEND[layer as keyof typeof samples]!.map((item) => item.color)
      const fieldColors = values.map((value) =>
        getFieldLayerColor(layer as keyof typeof samples, value)
      )
      expect(fieldColors).toEqual(legendColors)
    }
  )

  it('nu colorează terenul pe „Terenuri”, pe „Vânt” sau fără date meteo', () => {
    const sample = weather({ temperature_c: 20, wind_speed_kmh: 12 })
    expect(getFieldLayerColor('none', sample)).toBeNull()
    expect(getFieldLayerColor('wind', sample)).toBeNull()
    expect(getFieldLayerColor('temperature', undefined)).toBeNull()
  })
})
