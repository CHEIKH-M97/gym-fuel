import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/schema'
import { useSetting } from '../../db/settings'
import { MEALS, MEAL_LABELS } from '../../db/types'
import { fmtG, fmtKcal, sumEntries } from '../../lib/macros'
import { prettyDate, todayISO } from '../../lib/dates'
import Page, { Card } from '../../components/Page'

// Step 1 preview: read-only totals and entries, to check the seed data.
// The full Today screen (rings, day-type toggle, edit/delete, streak) comes in step 2.
export default function TodayPage() {
  const date = todayISO()
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).sortBy('createdAt'), [date])
  const day = useLiveQuery(() => db.days.get(date), [date])
  const targets = useSetting('targets')
  const dayType = day?.dayType ?? 'training'
  const target = targets[dayType]
  const totals = sumEntries(entries ?? [])

  const rows = [
    { label: 'Calories', eaten: totals.kcal, goal: target.kcal, unit: 'kcal', fmt: fmtKcal, color: 'bg-lime-400' },
    { label: 'Protein', eaten: totals.p, goal: target.p, unit: 'g', fmt: fmtG, color: 'bg-sky-400' },
    { label: 'Carbs', eaten: totals.c, goal: target.c, unit: 'g', fmt: fmtG, color: 'bg-amber-400' },
    { label: 'Fat', eaten: totals.f, goal: target.f, unit: 'g', fmt: fmtG, color: 'bg-rose-400' },
  ]

  return (
    <Page
      title="Today"
      action={
        <span className="rounded-full bg-neutral-800 px-3 py-1 text-sm text-neutral-300">
          {prettyDate(date)} · {dayType === 'training' ? 'Training' : 'Rest'}
        </span>
      }
    >
      <Card className="space-y-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium">{r.label}</span>
              <span className="text-neutral-400">
                {r.fmt(r.eaten)} / {r.goal} {r.unit}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-neutral-800">
              <div className={`h-full ${r.color}`} style={{ width: `${Math.min(100, (r.eaten / r.goal) * 100)}%` }} />
            </div>
          </div>
        ))}
      </Card>

      <div className="mt-4 space-y-3">
        {MEALS.map((meal) => {
          const items = (entries ?? []).filter((e) => e.meal === meal)
          if (!items.length) return null
          return (
            <Card key={meal}>
              <h2 className="mb-2 font-semibold">{MEAL_LABELS[meal]}</h2>
              <ul className="space-y-1 text-sm">
                {items.map((e) => (
                  <li key={e.id} className="flex justify-between gap-2">
                    <span>
                      {e.name} <span className="text-neutral-500">× {e.qty}</span>
                    </span>
                    <span className="text-neutral-400">{fmtKcal(e.kcal * e.qty)} kcal</span>
                  </li>
                ))}
              </ul>
            </Card>
          )
        })}
        {entries && entries.length === 0 && (
          <Card>
            <p className="text-neutral-400">Nothing logged yet today.</p>
          </Card>
        )}
      </div>
    </Page>
  )
}
