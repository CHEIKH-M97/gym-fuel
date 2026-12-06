/** Parse "1,5" or "1.5" → 1.5 (iPhone keyboards may use a comma). Empty/invalid → NaN. */
export function parseNum(s: string): number {
  const t = s.trim().replace(',', '.')
  return t === '' ? NaN : Number(t)
}
