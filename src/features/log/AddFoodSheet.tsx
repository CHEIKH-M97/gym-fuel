import { useState } from 'react'
import { Pencil } from 'lucide-react'
import type { Food, MealType } from '../../db/types'
import { kcalOf } from '../../lib/macros'
import Sheet from '../../components/Sheet'
import QtyPicker from '../../components/QtyPicker'
import MealPicker from '../../components/MealPicker'
import MacroLine from '../../components/MacroLine'

interface Props {
  food: Food | null
  initialQty: number
  meal: MealType
  onMealChange: (m: MealType) => void
  onAdd: (food: Food, qty: number) => void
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
  const totals = { kcal: kcalOf(food) * qty, p: food.p * qty, c: food.c * qty, f: food.f * qty }

  return (
    <div className="space-y-5">
      <QtyPicker value={qty} onChange={setQty} unitLabel={food.servingLabel} />
      <MacroLine totals={totals} />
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
          onClick={() => onAdd(food, qty)}
          className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300"
        >
          Add
        </button>
      </div>
    </div>
  )
}
