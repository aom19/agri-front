/**
 * Mărimea unei cifre dintr-un card: cea obișnuită cât timp încape pe un rând, altfel atât de mică
 * încât să se vadă întreagă (T144). O sumă tăiată se citește greșit. Elementul-părinte trebuie să
 * aibă `containerType: 'inline-size'`.
 */
export function fitFontSize(text: string, maxRem: number) {
  // lățimea textului aldin, în înălțimi de literă, cu puțină rezervă: semnele și literele subțiri
  // ocupă cam jumătate dintr-o cifră
  const narrow = text.match(/[\s.,:;|/()il-]/g)?.length ?? 0
  const width = (text.length - narrow) * 0.6 + narrow * 0.3
  return `min(${maxRem}rem, ${(100 / Math.max(width, 1)).toFixed(1)}cqi)`
}
