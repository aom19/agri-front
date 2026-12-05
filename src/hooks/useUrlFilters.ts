import { useSearchParams } from 'react-router-dom'

/**
 * Filtrele unei pagini, ținute în URL: un link copiat sau un refresh păstrează filtrarea.
 * Valorile goale nu apar în URL; schimbarea înlocuiește intrarea din istoric (Înapoi duce la
 * pagina anterioară, nu la filtrul anterior).
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()
  const values = Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<
    K,
    string
  >

  const update = (patch: Partial<Record<K, string>>) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(patch) as [K, string | undefined][]) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true }
    )

  const reset = () =>
    update(Object.fromEntries(keys.map((key) => [key, ''])) as Partial<Record<K, string>>)

  return { values, update, reset }
}
