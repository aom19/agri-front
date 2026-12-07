/** Doar o pagină din aplicație: „/planning?week=…”, nu o adresă externă. */
export function safeReturnPath(path: string | null): string | null {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : null
}
