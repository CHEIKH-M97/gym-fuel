import { ChevronRight, Star } from 'lucide-react'
import { MEALS, MEAL_LABELS, type Entry, type MealType } from '../../db/types'
import { entryTotals, fmtG, fmtKcal, sumEntries } from '../../lib/macros'
import { Card } from '../../components/Page'

interface Props {
  entries: Entry[]
  onSelect: (entry: Entry) => void
  /** When set, each meal gets a "save as favorite" button. */
  onSaveFavorite?: (meal: MealType, entries: Entry[]) => void
}

/** A day's entries grouped by meal; tap a row to edit it. Used by Today and History. */
export default function MealGroups({ entries, onSelect, onSaveFavorite }: Props) {
  return (
    <div className="space-y-3">
      {MEALS.map((meal) => {
        const items = entries.filter((e) => e.meal === meal)
        if (!items.length) return null
        const t = sumEntries(items)
        return (
          <Card key={meal} className="px-0 py-2">
            <div className="flex items-center gap-2 px-4 pt-1 pb-2">
              <h2 className="flex-1 font-semibold">{MEAL_LABELS[meal]}</h2>
              <span className="text-sm text-neutral-400">
                {fmtKcal(t.kcal)} kcal · <span className="text-sky-400">{fmtG(t.p)} P</span>
              </span>
              {onSaveFavorite && (
                <button
                  onClick={() => onSaveFavorite(meal, items)}
                  aria-label={`Save ${MEAL_LABELS[meal]} as favorite`}
                  className="-my-2 -mr-2 grid size-10 place-items-center rounded-xl text-neutral-500 active:bg-neutral-800"
                >
                  <Star size={18} />
                </button>
              )}
            </div>
            <ul>
              {items.map((e) => {
                const et = entryTotals(e)
                return (
                  <li key={e.id}>
                    <button
                      onClick={() => onSelect(e)}
                      className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-neutral-800"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{e.name}</span>
                        <span className="block truncate text-sm text-neutral-500">
                          {e.qty} × {e.servingLabel}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm">
                        <span className="block">{fmtKcal(et.kcal)} kcal</span>
                        <span className="block text-neutral-500">{fmtG(et.p)} g P</span>
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-neutral-600" aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>
        )
      })}
    </div>
  )
}
