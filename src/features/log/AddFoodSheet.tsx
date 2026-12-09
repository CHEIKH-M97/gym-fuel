import { useState, type ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import type { Food, MealType } from '../../db/types'
import { fmtKcal, kcalOf } from '../../lib/macros'
import { DISH_VERSIONS, dishOf, dishVersion, type DishVersion } from '../../db/dishes'
import Sheet from '../../components/Sheet'
import QtyPicker from '../../components/QtyPicker'
import MealPicker from '../../components/MealPicker'
import MacroLine from '../../components/MacroLine'

interface Props {
  food: Food | null
  initialQty: number
  meal: MealType
  onMealChange: (m: MealType) => void
  /** `bread`: half baguettes eaten with it (0 = none). */
  onAdd: (food: Food, qty: number, bread: number) => void
  onEditFood: (food: Food) => void
  onClose: () => void
}

/** Pick a quantity (and meal) for one food, then add it. */
export default function AddFoodSheet({ food, ...rest }: Props) {
  return (
    <Sheet open={food !== null} onClose={rest.onClose} title={food?.name ?? ''}>
      {food && <AddForm key={food.id} food={food} {...rest} />}
    </Sheet>
  )
}

function AddForm({ food, initialQty, meal, onMealChange, onAdd, onEditFood }: Omit<Props, 'food' | 'onClose'> & { food: Food }) {
  const [qty, setQty] = useState(initialQty)
  const [version, setVersion] = useState<DishVersion>('normal')
  const [bread, setBread] = useState(0)
  const dish = dishOf(food)
  const chosen = dish ? dishVersion(food, dish, version) : food
  const totals = { kcal: kcalOf(chosen) * qty, p: chosen.p * qty, c: chosen.c * qty, f: chosen.f * qty }

  return (
    <div className="space-y-5">
      <QtyPicker value={qty} onChange={setQty} unitLabel={food.servingLabel} />
      {dish && (
        <div className="space-y-3">
          <div>
            <span className="mb-1 block text-xs text-neutral-500">How rich was it? (oil, meat, size of the plate)</span>
            <div role="radiogroup" aria-label="How rich was it" className="grid grid-cols-3 gap-2">
              {DISH_VERSIONS.map((v) => (
                <Choice key={v} active={version === v} onClick={() => setVersion(v)}>
                  <span className="block capitalize">{v}</span>
                  <span className="block text-xs font-normal opacity-70">{fmtKcal(kcalOf(dishVersion(food, dish, v)))} kcal</span>
                </Choice>
              ))}
            </div>
          </div>
          {dish.bread && (
            <div>
              <span className="mb-1 block text-xs text-neutral-500">Bread with it (logged separately)</span>
              <div role="radiogroup" aria-label="Bread" className="grid grid-cols-3 gap-2">
                {[
                  [0, 'None'],
                  [0.5, '¼ baguette'],
                  [1, '½ baguette'],
                ].map(([n, label]) => (
                  <Choice key={n} active={bread === n} onClick={() => setBread(Number(n))}>
                    {label}
                  </Choice>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <MacroLine totals={totals} />
      {dish && (
        <p className="-mt-3 text-center text-xs text-neutral-500">
          {dish.confidence === 'rough' ? 'Rough estimate.' : 'Estimate from several recipes.'} Edit the food to match your home cooking.
        </p>
      )}
      <MealPicker value={meal} onChange={onMealChange} />
      <div className="flex gap-3">
        <button
          onClick={() => onEditFood(food)}
          aria-label="Edit food"
          className="grid h-12 w-12 place-items-center rounded-xl bg-neutral-800 text-neutral-300"
        >
          <Pencil size={18} />
        </button>
        <button
          onClick={() => onAdd(chosen, qty, bread)}
          className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300"
        >
          Add
        </button>
      </div>
    </div>
  )
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`min-h-11 rounded-xl px-1 py-1.5 text-sm font-medium ${active ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-800 text-neutral-300'}`}
    >
      {children}
    </button>
  )
}
