import { describe, expect, it } from 'vitest'
import { fitFontSize } from '../fitFontSize'

// T144: cifra din card se micșorează după lungimea ei și lățimea cardului, în loc să fie tăiată.
describe('fitFontSize', () => {
  it('păstrează mărimea obișnuită ca maxim și scade cu lungimea textului', () => {
    expect(fitFontSize('6', 1.7)).toBe('min(1.7rem, 100.0cqi)')
    expect(fitFontSize('1.634.629,76 lei', 1.7)).toBe('min(1.7rem, 12.8cqi)')
  })
})
