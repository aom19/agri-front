// Fără litere și cifre care se confundă (l, I, O, 0, 1): parola se dictează operatorului.
const LETTERS = 'abcdefghjkmnpqrstuvwxyz'
const DIGITS = '23456789'

function pick(alphabet: string, count: number) {
  const values = crypto.getRandomValues(new Uint32Array(count))
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('')
}

/** O parolă provizorie ușor de dictat (T68), de forma „Kmrt-4826”. */
export function generateTemporaryPassword() {
  const word = pick(LETTERS, 4)
  return `${word[0].toUpperCase()}${word.slice(1)}-${pick(DIGITS, 4)}`
}
