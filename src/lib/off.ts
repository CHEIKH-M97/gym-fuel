// Open Food Facts product lookup (API v3.6, the current recommended version). Free, no key, CORS enabled.
// Rate limit: 15 product reads per minute per user, plenty for scanning.
const API = 'https://world.openfoodfacts.org/api/v3.6/product/'
const FIELDS = [
  'product_name',
  'product_name_en',
  'product_name_fr',
  'generic_name',
  'brands',
  'quantity',
  'serving_quantity',
  'image_front_small_url',
  'nutrition',
].join(',')

export interface OffProduct {
  code: string
  name: string
  brand?: string
  imageUrl?: string
  /** Label values per 100 g (or 100 ml). Missing values are undefined. */
  per100: { kcal?: number; p?: number; c?: number; f?: number }
  /** Grams (or ml) in one serving, when the product lists it. */
  servingQty?: number
  unit: 'g' | 'ml'
}

export type OffResult = { kind: 'found'; product: OffProduct } | { kind: 'not-found' }

export class OffError extends Error {
  readonly kind: 'offline' | 'busy' | 'other'
  constructor(kind: OffError['kind'], message: string) {
    super(message)
    this.kind = kind
  }
}

/** EAN-8, UPC-A (12) or EAN-13 digits. */
export const isBarcode = (code: string) => /^(\d{8}|\d{12,13})$/.test(code)

export const offProductUrl = (code: string) => `https://world.openfoodfacts.org/product/${code}`

export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<OffResult> {
  let res: Response
  try {
    res = await fetch(`${API}${code}.json?fields=${FIELDS}`, { signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new OffError('offline', 'Can’t reach Open Food Facts. You can still enter the label values yourself.')
  }
  if (res.status === 404) return { kind: 'not-found' }
  if (res.status === 429 || res.status === 503)
    throw new OffError('busy', 'Open Food Facts is busy. Try again in a minute, or enter the label values yourself.')
  if (!res.ok) throw new OffError('other', `Open Food Facts error ${res.status}. You can enter the label values yourself.`)
  const json = (await res.json()) as { status?: string; product?: Record<string, unknown> }
  if (json.status === 'failure' || !json.product) return { kind: 'not-found' }
  return { kind: 'found', product: parseProduct(code, json.product) }
}

type Nutrient = { value?: number; unit?: string }

function parseProduct(code: string, p: Record<string, unknown>): OffProduct {
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
  const agg = (p.nutrition as { aggregated_set?: { per?: string; nutrients?: Record<string, Nutrient> } } | undefined)?.aggregated_set
  const n = agg?.nutrients ?? {}
  // Only per-100 values are used; a set given per serving is left for the user to fill in.
  const per100 = !agg?.per || /^100\s*(g|ml)$/i.test(agg.per)
  const val = (key: string) => {
    const v = n[key]?.value
    return per100 && typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : undefined
  }
  let kcal = val('energy-kcal')
  if (kcal === undefined && per100 && n.energy?.unit === 'kJ' && typeof n.energy.value === 'number')
    kcal = Math.round(n.energy.value / 4.184)

  const quantity = str(p.quantity) ?? ''
  const unit = /\d\s*(ml|cl|l)\b/i.test(quantity) || /ml/i.test(agg?.per ?? '') ? 'ml' : 'g'
  const servingQty = Number(p.serving_quantity) // number or numeric string; NaN when missing
  const brand = str(p.brands)?.split(',')[0].trim()

  return {
    code,
    name: capitalize(str(p.product_name) ?? str(p.product_name_en) ?? str(p.product_name_fr) ?? str(p.generic_name) ?? ''),
    brand,
    imageUrl: str(p.image_front_small_url),
    per100: { kcal, p: val('proteins'), c: val('carbohydrates'), f: val('fat') },
    servingQty: servingQty > 0 && servingQty < 5000 ? servingQty : undefined,
    unit,
  }
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
