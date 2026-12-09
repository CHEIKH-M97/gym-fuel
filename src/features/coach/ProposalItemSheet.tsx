import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { ProposalItem } from '../../db/types'
import { kcalOf } from '../../lib/macros'
import { parseNum } from '../../lib/parse'
import Sheet from '../../components/Sheet'
import QtyPicker from '../../components/QtyPicker'
import MacroLine from '../../components/MacroLine'

interface Props {
  item: ProposalItem | null
  onSave: (item: ProposalItem) => void
  onRemove: () => void
  onClose: () => void
}

/** Edit one line of an AI log card before confirming it. */
export default function ProposalItemSheet({ item, ...rest }: Props) {
  return (
    <Sheet open={item !== null} onClose={rest.onClose} title="Edit item">
      {item && <ItemForm item={item} {...rest} />}
    </Sheet>
  )
}

const MACROS = [
  { key: 'p', label: 'Protein' },
  { key: 'c', label: 'Carbs' },
  { key: 'f', label: 'Fat' },
] as const

function ItemForm({ item, onSave, onRemove }: Omit<Props, 'item' | 'onClose'> & { item: ProposalItem }) {
  const [name, setName] = useState(item.name)
  const [serving, setServing] = useState(item.servingLabel)
  const [qty, setQty] = useState(item.qty)
  const [macros, setMacros] = useState({ p: String(item.p), c: String(item.c), f: String(item.f) })
  const [confirmRemove, setConfirmRemove] = useState(false)

  const p = parseNum(macros.p)
  const c = parseNum(macros.c)
  const f = parseNum(macros.f)
  const valid = name.trim() !== '' && serving.trim() !== '' && [p, c, f].every((n) => Number.isFinite(n) && n >= 0)
  const sameMacros = p === item.p && c === item.c && f === item.f
  const explicitKcal = sameMacros && item.kcal !== undefined ? { kcal: item.kcal } : {}
  const perServing = valid ? { p, c, f, ...explicitKcal } : { p: 0, c: 0, f: 0 }
  const totals = { kcal: kcalOf(perServing) * qty, p: perServing.p * qty, c: perServing.c * qty, f: perServing.f * qty }

  const save = () => {
    if (!valid) return
    const next: ProposalItem = { name: name.trim(), servingLabel: serving.trim(), qty, p, c, f, ...explicitKcal, ...(item.ai ? { ai: item.ai } : {}) }
    // Still the library food only if its name, serving and macros are unchanged.
    const sameFood =
      item.foodId !== undefined &&
      next.name === item.name &&
      next.servingLabel === item.servingLabel &&
      sameMacros
    if (sameFood) next.foodId = item.foodId
    onSave(next)
  }

  const field = 'h-11 w-full rounded-lg bg-neutral-800 px-3 text-base outline-none focus:ring-2 focus:ring-lime-400'
  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1 block text-xs text-neutral-500">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-neutral-500">One serving</span>
        <input value={serving} onChange={(e) => setServing(e.target.value)} className={field} />
      </label>
      <div>
        <span className="mb-1 block text-xs text-neutral-500">Macros per serving (g)</span>
        <div className="grid grid-cols-3 gap-2">
          {MACROS.map(({ key, label }) => (
            <label key={key} className="block">
              <span className="mb-1 block text-xs text-neutral-500">{label}</span>
              <input
                inputMode="decimal"
                value={macros[key]}
                onChange={(e) => setMacros((m) => ({ ...m, [key]: e.target.value }))}
                onFocus={(e) => e.target.select()}
                className={`${field} text-center font-semibold tabular-nums`}
              />
            </label>
          ))}
        </div>
      </div>
      <QtyPicker value={qty} onChange={setQty} unitLabel={serving} />
      <MacroLine totals={totals} />
      <div className="flex gap-3">
        <button
          onClick={() => (confirmRemove ? onRemove() : setConfirmRemove(true))}
          className={`flex h-12 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold ${
            confirmRemove ? 'bg-rose-500 text-white' : 'bg-neutral-800 text-rose-400'
          }`}
        >
          <Trash2 size={16} aria-hidden /> {confirmRemove ? 'Tap to remove' : 'Remove'}
        </button>
        <button
          onClick={save}
          disabled={!valid}
          className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300 disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  )
}
