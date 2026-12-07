import { useEffect, useState } from 'react'
import { ExternalLink, Loader2 } from 'lucide-react'
import type { Food } from '../../db/types'
import { saveFood } from '../../db/logging'
import { lookupBarcode, OffError, offProductUrl, type OffProduct } from '../../lib/off'
import { kcalOf } from '../../lib/macros'
import { parseNum } from '../../lib/parse'
import Sheet from '../../components/Sheet'
import MacroLine from '../../components/MacroLine'

interface Props {
  /** Scanned code with no match in the library; null = closed. */
  code: string | null
  onSaved: (food: Food) => void
  onClose: () => void
}

/** New barcode: look it up on Open Food Facts, let the user check it, save it to the library. */
export default function BarcodeFoodSheet({ code, onSaved, onClose }: Props) {
  return (
    <Sheet open={code !== null} onClose={onClose} title="New product">
      {code && <Lookup key={code} code={code} onSaved={onSaved} />}
    </Sheet>
  )
}

type State = { kind: 'loading' } | { kind: 'found'; product: OffProduct } | { kind: 'missing'; note: string }

function Lookup({ code, onSaved }: { code: string; onSaved: (food: Food) => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12_000)
    lookupBarcode(code, controller.signal)
      .then((r) =>
        setState(
          r.kind === 'found'
            ? r
            : { kind: 'missing', note: 'Not in Open Food Facts yet. Enter the values from the label (per 100 g).' },
        ),
      )
      .catch((e: unknown) => {
        if (controller.signal.aborted && !(e instanceof OffError))
          return setState({ kind: 'missing', note: 'Open Food Facts didn’t answer. Enter the values from the label.' })
        setState({ kind: 'missing', note: e instanceof OffError ? e.message : 'Lookup failed. Enter the values from the label.' })
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [code])

  if (state.kind === 'loading')
    return (
      <p className="flex items-center gap-2 py-6 text-neutral-400">
        <Loader2 size={18} className="animate-spin" aria-hidden /> Looking up {code}…
      </p>
    )
  return (
    <ProductForm
      code={code}
      product={state.kind === 'found' ? state.product : undefined}
      note={state.kind === 'missing' ? state.note : undefined}
      onSaved={onSaved}
    />
  )
}

const FIELDS = [
  { key: 'kcal', label: 'kcal' },
  { key: 'p', label: 'Protein' },
  { key: 'c', label: 'Carbs' },
  { key: 'f', label: 'Fat' },
] as const
type Key = (typeof FIELDS)[number]['key']

const fmt = (n: number | undefined) => (n === undefined ? '' : String(n))

function ProductForm({ code, product, note, onSaved }: { code: string; product?: OffProduct; note?: string; onSaved: (food: Food) => void }) {
  const unit = product?.unit ?? 'g'
  const servingQty = product?.servingQty
  const defaultName = product
    ? product.brand && !product.name.toLowerCase().includes(product.brand.toLowerCase())
      ? `${product.name} (${product.brand})`
      : product.name
    : ''
  const [name, setName] = useState(defaultName.trim())
  const [per100, setPer100] = useState<Record<Key, string>>({
    kcal: fmt(product?.per100.kcal),
    p: fmt(product?.per100.p),
    c: fmt(product?.per100.c),
    f: fmt(product?.per100.f),
  })
  const [grams, setGrams] = useState(String(servingQty ?? 100))
  const [saving, setSaving] = useState(false)

  const num = (k: Key) => parseNum(per100[k])
  const macrosOk = (['p', 'c', 'f'] as const).every((k) => Number.isFinite(num(k)) && num(k) >= 0)
  const kcalText = per100.kcal.trim()
  const kcalOk = kcalText === '' || (Number.isFinite(num('kcal')) && num('kcal') >= 0)
  const g = parseNum(grams)
  const gramsOk = Number.isFinite(g) && g > 0 && g <= 5000
  const valid = name.trim() !== '' && macrosOk && kcalOk && gramsOk
  const missing = product && (['p', 'c', 'f'] as const).some((k) => product.per100[k] === undefined)

  // Per-serving values for the food that gets saved.
  const factor = gramsOk ? g / 100 : 0
  const round1 = (n: number) => Math.round(n * 10) / 10
  const serving = macrosOk
    ? {
        p: round1(num('p') * factor),
        c: round1(num('c') * factor),
        f: round1(num('f') * factor),
        kcal: kcalText ? Math.round(num('kcal') * factor) : undefined,
      }
    : { p: 0, c: 0, f: 0, kcal: undefined }
  const totals = { kcal: kcalOf(serving), p: serving.p, c: serving.c, f: serving.f }
  const servingLabel = gramsOk
    ? `${round1(g)} ${unit}${servingQty !== undefined && g === servingQty && g !== 100 ? ' (1 serving)' : ''}`
    : ''

  const save = async () => {
    if (!valid) return
    setSaving(true)
    try {
      const food = await saveFood({
        name: name.trim(),
        servingLabel,
        p: serving.p,
        c: serving.c,
        f: serving.f,
        ...(serving.kcal !== undefined ? { kcal: serving.kcal } : {}),
        source: 'barcode',
        barcode: code,
      })
      onSaved(food)
    } finally {
      setSaving(false)
    }
  }

  const field = 'h-11 w-full rounded-lg bg-neutral-800 px-3 text-base outline-none focus:ring-2 focus:ring-lime-400'
  const chip = (active: boolean) =>
    `h-10 rounded-xl px-3 text-sm font-medium ${active ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-800 text-neutral-300'}`

  return (
    <div className="space-y-4">
      {product ? (
        <div className="flex items-center gap-3">
          {product.imageUrl && (
            <img src={product.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain" />
          )}
          <p className="text-sm text-neutral-400">
            From Open Food Facts. Check it against the label{missing ? '; some values are missing' : ''}.{' '}
            <a href={offProductUrl(code)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-lime-400">
              View <ExternalLink size={12} aria-hidden />
            </a>
          </p>
        </div>
      ) : (
        <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-300">{note}</p>
      )}

      <label className="block">
        <span className="mb-1 block text-xs text-neutral-500">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Skyr nature" className={field} />
      </label>

      <div>
        <span className="mb-1 block text-xs text-neutral-500">Per 100 {unit} (from the label)</span>
        <div className="grid grid-cols-4 gap-2">
          {FIELDS.map(({ key, label }) => (
            <label key={key} className="block">
              <span className="mb-1 block text-xs text-neutral-500">{label}</span>
              <input
                inputMode="decimal"
                value={per100[key]}
                onChange={(e) => setPer100((v) => ({ ...v, [key]: e.target.value }))}
                onFocus={(e) => e.target.select()}
                placeholder={key === 'kcal' ? 'auto' : ''}
                aria-label={`${label} per 100 ${unit}`}
                className={`${field} px-1 text-center font-semibold tabular-nums`}
              />
            </label>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block text-xs text-neutral-500">One serving in the app</span>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setGrams('100')} className={chip(g === 100)}>
            100 {unit}
          </button>
          {servingQty !== undefined && servingQty !== 100 && (
            <button onClick={() => setGrams(String(servingQty))} className={chip(g === servingQty)}>
              1 serving · {servingQty} {unit}
            </button>
          )}
          <label className="flex items-center gap-1.5">
            <input
              inputMode="decimal"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-label={`Serving size in ${unit}`}
              className="h-10 w-20 rounded-xl bg-neutral-800 px-2 text-center text-base font-semibold tabular-nums outline-none focus:ring-2 focus:ring-lime-400"
            />
            <span className="text-sm text-neutral-400">{unit}</span>
          </label>
        </div>
      </div>

      <MacroLine totals={totals} />
      <button
        onClick={save}
        disabled={!valid || saving}
        className="h-12 w-full rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300 disabled:opacity-40"
      >
        Save to my foods
      </button>
      <p className="text-center text-xs text-neutral-500">Barcode {code} · next time it opens straight from your library</p>
    </div>
  )
}
