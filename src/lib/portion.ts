// "0.5 × 1/2 baguette" is easy to misread as half a baguette. These helpers write the real amount: "1/4 baguette".

const FRACTIONS: [number, string][] = [
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [1 / 2, '1/2'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
]

function amount(n: number): string {
  const whole = Math.floor(n + 0.01)
  const rest = n - whole
  if (Math.abs(rest) <= 0.01) return String(whole)
  const fraction = FRACTIONS.find(([v]) => Math.abs(v - rest) < 0.02)?.[1]
  if (!fraction) return String(Math.round(n * 100) / 100)
  return whole ? `${whole} ${fraction}` : fraction
}

function plural(word: string): string {
  if (/[^aeiou]y$/i.test(word)) return word.replace(/y$/i, 'ies')
  if (/(?:s|x|sh|ch)$/i.test(word)) return `${word}es`
  return `${word}s`
}

/** The total amount of `qty` servings, in plain words: (3, "100 g") → "300 g". */
export function portionText(qty: number, servingLabel: string): string {
  const label = servingLabel.trim()
  const metric = /^(\d+(?:\.\d+)?)\s*(g|ml)$/i.exec(label)
  if (metric) return `${Math.round(qty * Number(metric[1]))} ${metric[2]}`
  if (Math.abs(qty - 1) < 0.01) return label
  const fraction = /^(\d+)\/(\d+)\s+([a-z]+)$/i.exec(label)
  if (fraction) {
    const n = (qty * Number(fraction[1])) / Number(fraction[2])
    return `${amount(n)} ${n > 1.01 ? plural(fraction[3]) : fraction[3]}`
  }
  const unit = /^1\s+([a-z]+)(\s*\(.*\))?$/i.exec(label)
  if (unit) {
    const word = unit[1].length > 2 && !/^(?:tbsp|tsp)$/i.test(unit[1]) && qty > 1.01 ? plural(unit[1]) : unit[1]
    return `${amount(qty)} ${word}${unit[2] ? unit[2].replace(/\)$/, ' each)') : ''}`
  }
  return `${amount(qty)} × ${label}`
}

/** The smallest sensible change to a portion, in servings. */
export function portionStep(qty: number, servingLabel: string): number {
  if (qty % 1 !== 0) return 0.5
  return /^\d+(?:\.\d+)?\s*(?:g|ml)\b|^\d+\/\d+|tbsp|tsp|plate|bowl|glass|cup|sandwich/i.test(servingLabel) ? 0.5 : 1
}

/**
 * Macros the model gave for one serving. It sometimes sends the total for all servings instead; that shows
 * when the macros weigh more than the serving itself, e.g. 110 g of macros in "1 patty (80 g)".
 */
export function perServing<M extends { p: number; c: number; f: number }>(m: M, qty: number, servingLabel: string): M {
  const grams = Number(/(\d+(?:\.\d+)?)\s*g\b/i.exec(servingLabel)?.[1])
  if (!grams || qty <= 1 || m.p + m.c + m.f <= grams) return m
  return { ...m, p: m.p / qty, c: m.c / qty, f: m.f / qty }
}
