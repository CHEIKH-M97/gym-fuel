import { MEALS, MEAL_LABELS, type MealType } from '../db/types'

/** 3×2 grid of meal buttons. */
export default function MealPicker({ value, onChange }: { value: MealType; onChange: (m: MealType) => void }) {
  return (
    <div role="radiogroup" aria-label="Meal" className="grid grid-cols-3 gap-2">
      {MEALS.map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          className={`h-11 rounded-xl text-sm font-medium ${
            value === m ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-800 text-neutral-300 active:bg-neutral-700'
          }`}
        >
          {MEAL_LABELS[m]}
        </button>
      ))}
    </div>
  )
}
