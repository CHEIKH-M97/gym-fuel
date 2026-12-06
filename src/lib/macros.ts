import type { Entry, Macros } from '../db/types'

/** kcal for one serving: explicit value if present, else 4P + 4C + 9F. */
export function kcalOf(m: Macros): number {
  return m.kcal ?? 4 * m.p + 4 * m.c + 9 * m.f
}

export interface Totals {
  kcal: number
  p: number
  c: number
  f: number
}

export const ZERO: Totals = { kcal: 0, p: 0, c: 0, f: 0 }

export function entryTotals(e: Entry): Totals {
  return { kcal: e.kcal * e.qty, p: e.p * e.qty, c: e.c * e.qty, f: e.f * e.qty }
}

export function sumEntries(entries: Entry[]): Totals {
  return entries.reduce((acc, e) => {
    const t = entryTotals(e)
    return { kcal: acc.kcal + t.kcal, p: acc.p + t.p, c: acc.c + t.c, f: acc.f + t.f }
  }, ZERO)
}

/** Round for display: whole numbers for kcal, one decimal at most for grams. */
export const fmtKcal = (n: number) => Math.round(n).toString()
export const fmtG = (n: number) => (Math.round(n * 10) / 10).toString()
