import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search, Trash2, X } from 'lucide-react'
import { db } from '../../db/schema'
import { deleteTemplate, itemsTotals, saveTemplate, type TemplateDraft } from '../../db/logging'
import type { Food, TemplateItem } from '../../db/types'
import { parseNum } from '../../lib/parse'
import { matches } from '../../lib/text'
import Sheet from '../../components/Sheet'
import MacroLine from '../../components/MacroLine'
import FoodList from '../log/FoodList'

interface Props {
  draft: TemplateDraft | null
  onClose: () => void
  onSaved?: (name: string) => void
}

/** Create or edit a favorite (a saved combo of foods). */
export default function TemplateEditSheet({ draft, onClose, onSaved }: Props) {
  return (
    <Sheet open={draft !== null} onClose={onClose} title={draft?.id !== undefined ? 'Edit favorite' : 'New favorite'}>
      {draft && <TemplateForm key={draft.id ?? 'new'} draft={draft} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  )
}

function TemplateForm({ draft, onClose, onSaved }: Props & { draft: TemplateDraft }) {
  const foods = useLiveQuery(() => db.foods.orderBy('name').toArray(), []) ?? []
  const foodsById = new Map(foods.map((f) => [f.id!, f]))
  const [name, setName] = useState(draft.name)
  // qtyText keeps what the user typed ("1,5") while editing.
  const [items, setItems] = useState(draft.items.map((i) => ({ ...i, qtyText: String(i.qty) })))
  const [adding, setAdding] = useState(draft.items.length === 0)
  const [query, setQuery] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const parsedItems: TemplateItem[] = items.map(({ foodId, qtyText }) => ({ foodId, qty: parseNum(qtyText) }))
  const itemsValid = parsedItems.length > 0 && parsedItems.every((i) => Number.isFinite(i.qty) && i.qty > 0)
  const valid = name.trim() !== '' && itemsValid
  const totals = itemsTotals(
    parsedItems.filter((i) => Number.isFinite(i.qty)),
    foodsById,
  )

  const addFood = (food: Food) => {
    setItems((list) => [...list, { foodId: food.id!, qty: 1, qtyText: '1' }])
    setAdding(false)
    setQuery('')
  }

  const save = async () => {
    if (!valid) return
    await saveTemplate({ id: draft.id, meal: draft.meal, name: name.trim(), items: parsedItems })
    onSaved?.(name.trim())
    onClose()
  }

  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteTemplate(draft.id!)
    onClose()
  }

  const results = foods.filter((f) => matches(f.name, query)).slice(0, 30)

  return (
    <div className="space-y-4">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name, e.g. My usual breakfast"
        aria-label="Favorite name"
        className="h-12 w-full rounded-xl bg-neutral-800 px-3 font-medium outline-none focus:ring-2 focus:ring-lime-400"
      />

      {items.length > 0 && (
        <ul className="divide-y divide-white/5 rounded-xl bg-neutral-800/60">
          {items.map((item, idx) => {
            const food = foodsById.get(item.foodId)
            return (
              <li key={idx} className="flex items-center gap-2 py-1.5 pr-1 pl-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{food?.name ?? 'Deleted food'}</span>
                  <span className="block truncate text-xs text-neutral-500">{food?.servingLabel}</span>
                </span>
                <span className="text-sm text-neutral-500">×</span>
                <input
                  inputMode="decimal"
                  aria-label={`Quantity of ${food?.name ?? 'item'}`}
                  value={item.qtyText}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    setItems((list) => list.map((it, i) => (i === idx ? { ...it, qtyText: e.target.value } : it)))
                  }
                  className="h-10 w-14 rounded-lg bg-neutral-900 text-center font-semibold outline-none focus:ring-2 focus:ring-lime-400"
                />
                <button
                  aria-label={`Remove ${food?.name ?? 'item'}`}
                  onClick={() => setItems((list) => list.filter((_, i) => i !== idx))}
                  className="grid size-10 place-items-center rounded-lg text-neutral-500 active:bg-neutral-700"
                >
                  <X size={18} />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {adding ? (
        <div className="space-y-2">
          <label className="flex h-12 items-center gap-2 rounded-xl bg-neutral-800 px-3">
            <Search size={18} className="text-neutral-500" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search foods to add"
              aria-label="Search foods to add"
              className="min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>
          <div className="max-h-72 overflow-y-auto rounded-2xl">
            <FoodList foods={results} onSelect={addFood} />
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-700 text-sm font-medium text-neutral-300"
        >
          <Plus size={18} aria-hidden /> Add food
        </button>
      )}

      {items.length > 0 && <MacroLine totals={totals} />}

      <div className="flex gap-3">
        {draft.id !== undefined && (
          <button
            onClick={remove}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold ${
              confirmDelete ? 'flex-1 bg-rose-500 text-white' : 'bg-neutral-800 text-rose-400'
            }`}
          >
            <Trash2 size={18} aria-hidden />
            {confirmDelete ? 'Tap again to delete' : <span className="sr-only">Delete favorite</span>}
          </button>
        )}
        {!confirmDelete && (
          <button
            onClick={save}
            disabled={!valid}
            className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            Save favorite
          </button>
        )}
      </div>
    </div>
  )
}
