import { ChevronRight } from 'lucide-react'
import type { Food } from '../../db/types'
import { fmtG, fmtKcal, kcalOf } from '../../lib/macros'

interface Props {
  foods: Food[]
  onSelect: (food: Food) => void
  /** Optional per-row note shown before the macros, e.g. last quantity. */
  note?: (food: Food) => string | undefined
}

/** Tappable list of foods with per-serving macros. */
export default function FoodList({ foods, onSelect, note }: Props) {
  return (
    <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/5">
      {foods.map((food) => {
        const n = note?.(food)
        return (
          <li key={food.id}>
            <button
              onClick={() => onSelect(food)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-neutral-800"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{food.name}</span>
                <span className="block truncate text-sm text-neutral-500">
                  {n && <span className="font-medium text-lime-400">{n} · </span>}
                  {food.servingLabel} · {fmtKcal(kcalOf(food))} kcal ·{' '}
                  <span className="text-sky-400/80">{fmtG(food.p)} P</span>
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-neutral-600" aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
