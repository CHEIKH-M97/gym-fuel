import { Pencil, Plus, Star } from 'lucide-react'
import type { Food, MealTemplate } from '../../db/types'
import { itemsTotals } from '../../db/logging'
import { fmtG, fmtKcal } from '../../lib/macros'

interface Props {
  templates: MealTemplate[]
  foodsById: Map<number, Food>
  onLog: (t: MealTemplate) => void
  onEdit: (t: MealTemplate) => void
  onNew: () => void
}

/** Horizontally scrolling favorite cards. Tap a card to log it in one tap. */
export default function FavoritesRow({ templates, foodsById, onLog, onEdit, onNew }: Props) {
  return (
    <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {templates.map((t) => {
        const totals = itemsTotals(t.items, foodsById)
        const summary = t.items
          .map((i) => `${foodsById.get(i.foodId)?.name ?? '?'} ×${i.qty}`)
          .join(', ')
        return (
          <div key={t.id} className="relative w-44 shrink-0 snap-start">
            <button
              onClick={() => onLog(t)}
              aria-label={`Log ${t.name}`}
              className="flex h-full w-full flex-col rounded-2xl bg-neutral-900 p-3 pr-10 text-left ring-1 ring-white/5 active:bg-neutral-800"
            >
              <span className="flex items-center gap-1.5 font-semibold">
                <Star size={14} className="shrink-0 fill-lime-400 text-lime-400" aria-hidden />
                <span className="line-clamp-2">{t.name}</span>
              </span>
              <span className="mt-1 line-clamp-2 text-xs text-neutral-500">{summary}</span>
              <span className="mt-auto pt-2 text-sm">
                {fmtKcal(totals.kcal)} kcal · <span className="text-sky-400">{fmtG(totals.p)} P</span>
              </span>
            </button>
            <button
              onClick={() => onEdit(t)}
              aria-label={`Edit ${t.name}`}
              className="absolute top-1 right-1 grid size-10 place-items-center rounded-xl text-neutral-500 active:bg-neutral-700"
            >
              <Pencil size={16} />
            </button>
          </div>
        )
      })}
      <button
        onClick={onNew}
        className="flex w-28 shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-neutral-700 text-sm text-neutral-400"
      >
        <Plus size={20} aria-hidden />
        New favorite
      </button>
    </div>
  )
}
