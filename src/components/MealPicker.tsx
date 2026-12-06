import { MEALS, MEAL_LABELS, type MealType } from '../db/types'

interface Props {
  value: MealType
  onChange: (m: MealType) => void
  /** "grid": 3×2 buttons (sheets). "row": one horizontally scrolling row of chips (page header). */
  variant?: 'grid' | 'row'
}

export default function MealPicker({ value, onChange, variant = 'grid' }: Props) {
  const row = variant === 'row'
  return (
    <div
      role="radiogroup"
      aria-label="Meal"
      className={row ? '-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]' : 'grid grid-cols-3 gap-2'}
    >
      {MEALS.map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          className={`h-11 shrink-0 rounded-xl text-sm font-medium ${row ? 'px-4' : ''} ${
            value === m ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-800 text-neutral-300 active:bg-neutral-700'
          }`}
        >
          {MEAL_LABELS[m]}
        </button>
      ))}
    </div>
  )
}
