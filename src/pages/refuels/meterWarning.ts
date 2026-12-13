/** Peste atâtea ore față de cele știute, cifra e mai degrabă o greșeală de tastare (T136). */
const MAX_JUMP_HOURS = 500
/** Fără ore știute, puține utilaje agricole trec de pragul acesta. */
const MAX_UNKNOWN_HOURS = 20000

/** Avertismentul pentru ore de pe bord neobișnuit de mari; null când cifra e plauzibilă. */
export function meterWarning(hours: number | null, knownHours?: number | null): string | null {
  if (hours == null) return null
  if (knownHours == null) {
    return hours > MAX_UNKNOWN_HOURS
      ? `${Math.round(hours)} h e foarte mult pentru un utilaj. Verifică cifra.`
      : null
  }
  const jump = Math.round(hours - knownHours)
  return jump > MAX_JUMP_HOURS
    ? `Cu ${jump} h peste cele știute (${Math.round(knownHours)} h). Verifică cifra.`
    : null
}
