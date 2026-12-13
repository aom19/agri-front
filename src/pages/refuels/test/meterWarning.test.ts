import { describe, expect, it } from 'vitest'
import { meterWarning } from '../meterWarning'

describe('meterWarning (T136)', () => {
  it('tace la valori plauzibile sau lipsă', () => {
    expect(meterWarning(null, 1000)).toBeNull()
    expect(meterWarning(1012, 1000)).toBeNull()
    expect(meterWarning(900, 1000)).toBeNull()
    expect(meterWarning(12000, null)).toBeNull()
  })

  it('avertizează la un salt mare față de orele știute', () => {
    expect(meterWarning(10120, 1012)).toBe('Cu 9108 h peste cele știute (1012 h). Verifică cifra.')
  })

  it('avertizează la o cifră uriașă și când mașina nu are ore', () => {
    expect(meterWarning(99999)).toContain('Verifică cifra')
  })
})
