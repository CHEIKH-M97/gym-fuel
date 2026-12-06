import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2 } from 'lucide-react'
import type { Food } from '../../db/types'
import { deleteFood, saveFood, templatesUsingFood } from '../../db/logging'
import { kcalOf } from '../../lib/macros'
import { parseNum } from '../../lib/parse'
import Sheet from '../../components/Sheet'

export interface FoodEditTarget {
  /** Existing food to edit, or undefined to create a new one. */
  food?: Food
  /** Prefill for a new food's name (e.g. the search text). */
  name?: string
}

interface Props {
  target: FoodEditTarget | null
  onClose: () => void
  /** Called after saving with the stored food. */
  onSaved: (food: Food, isNew: boolean) => void
}

export default function FoodEditSheet({ target, onClose, onSaved }: Props) {
  const title = target?.food ? 'Edit food' : 'New food'
  return (
    <Sheet open={target !== null} onClose={onClose} title={title}>
      {target && <FoodForm key={target.food?.id ?? 'new'} target={target} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  )
}

const numStr = (n: number | undefined) => (n === undefined ? '' : String(n))

function FoodForm({ target, onClose, onSaved }: Props & { target: FoodEditTarget }) {
  const f = target.food
  const [name, setName] = useState(f?.name ?? target.name ?? '')
  const [serving, setServing] = useState(f?.servingLabel ?? '')
  const [p, setP] = useState(numStr(f?.p))
  const [c, setC] = useState(numStr(f?.c))
  const [fat, setFat] = useState(numStr(f?.f))
  const [kcal, setKcal] = useState(numStr(f?.kcal))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const foodId = f?.id
  const usedIn =
    useLiveQuery(async () => (foodId === undefined ? 0 : (await templatesUsingFood(foodId)).length), [foodId]) ?? 0

  // Empty macro fields count as 0; kcal stays optional.
  const num = (s: string) => (s.trim() === '' ? 0 : parseNum(s))
  const macros = { p: num(p), c: num(c), f: num(fat) }
  const kcalNum = kcal.trim() === '' ? undefined : parseNum(kcal)
  const macrosValid = Object.values(macros).every((n) => Number.isFinite(n) && n >= 0)
  const kcalValid = kcalNum === undefined || (Number.isFinite(kcalNum) && kcalNum >= 0)
  const valid = name.trim() !== '' && macrosValid && kcalValid
  const computedKcal = macrosValid ? Math.round(kcalOf(macros)) : null

  const save = async () => {
    if (!valid) return
    const food = await saveFood({
      id: f?.id,
      name: name.trim(),
      servingLabel: serving.trim() || '1 serving',
      ...macros,
      kcal: kcalNum,
      source: f?.source ?? 'custom',
      ...(f?.barcode ? { barcode: f.barcode } : {}),
    })
    onSaved(food, !f)
  }

  const remove = async () => {
    if (!f?.id) return
    if (!confirmDelete) return setConfirmDelete(true)
    await deleteFood(f.id)
    onClose()
  }

  const field = 'h-12 w-full rounded-xl bg-neutral-800 px-3 outline-none focus:ring-2 focus:ring-lime-400'

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1 block text-sm text-neutral-400">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="e.g. Lablabi" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-neutral-400">Serving</span>
        <input
          value={serving}
          onChange={(e) => setServing(e.target.value)}
          className={field}
          placeholder="e.g. 1 bowl, 100 g, 1 sandwich"
        />
      </label>
      <div>
        <span className="mb-1 block text-sm text-neutral-400">Per serving</span>
        <div className="grid grid-cols-4 gap-2">
          <MacroInput label="Protein" value={p} onChange={setP} />
          <MacroInput label="Carbs" value={c} onChange={setC} />
          <MacroInput label="Fat" value={fat} onChange={setFat} />
          <MacroInput label="kcal" value={kcal} onChange={setKcal} placeholder={computedKcal?.toString() ?? ''} />
        </div>
        <p className="mt-1.5 text-xs text-neutral-500">
          Leave kcal empty to use 4·P + 4·C + 9·F{computedKcal !== null && ` (${computedKcal} kcal)`}.
        </p>
      </div>

      {confirmDelete && (
        <p className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-300">
          Past log entries stay as they are.
          {usedIn > 0 && ` It will also be removed from ${usedIn} favorite${usedIn > 1 ? 's' : ''}.`}
        </p>
      )}

      <div className="flex gap-3">
        {f && (
          <button
            onClick={remove}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold ${
              confirmDelete ? 'flex-1 bg-rose-500 text-white' : 'bg-neutral-800 text-rose-400'
            }`}
          >
            <Trash2 size={18} aria-hidden />
            {confirmDelete ? 'Tap again to delete' : <span className="sr-only">Delete food</span>}
          </button>
        )}
        {!confirmDelete && (
          <button
            onClick={save}
            disabled={!valid}
            className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            {f ? 'Save' : 'Create food'}
          </button>
        )}
      </div>
    </div>
  )
}

function MacroInput(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-neutral-500">{props.label}</span>
      <input
        inputMode="decimal"
        value={props.value}
        placeholder={props.placeholder ?? '0'}
        onChange={(e) => props.onChange(e.target.value)}
        className="h-11 w-full rounded-lg bg-neutral-800 px-2 text-center font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-neutral-600 focus:ring-2 focus:ring-lime-400"
      />
    </label>
  )
}
