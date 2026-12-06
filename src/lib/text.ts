/** Lowercase and strip accents, so "delice" matches "Délice". */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

/** Every word of the query appears somewhere in the text. */
export function matches(text: string, query: string): boolean {
  const t = normalize(text)
  return normalize(query)
    .split(/\s+/)
    .every((w) => t.includes(w))
}
