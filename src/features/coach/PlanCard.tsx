import { TriangleAlert } from 'lucide-react'
import type { MealPlan } from '../../db/types'
import MacroHero from './MacroHero'

/** A meal plan. Portions and totals were worked out by the app. */
export default function PlanCard({ plan }: { plan: MealPlan }) {
  return (
    <section
      aria-label={`Meal plan: ${plan.title}`}
      className="rounded-3xl bg-neutral-900 bg-gradient-to-b from-cyan-400/10 to-transparent to-35% p-5 ring-1 ring-white/10"
    >
      <p className="text-sm text-neutral-400">{plan.dayType === 'training' ? 'Training day' : 'Rest day'}</p>
      <h2 className="mb-3 text-lg leading-snug font-bold">{plan.title}</h2>
      <MacroHero totals={plan.total} />
      <p className="mt-3 text-sm text-neutral-400 tabular-nums">
        Target {plan.target.kcal} kcal · {plan.target.p} g protein
        {plan.eaten && `. Includes ${plan.eaten.kcal} kcal already eaten today.`}
      </p>
      {plan.warnings.map((w) => (
        <p key={w} className="mt-2 flex gap-2 text-sm text-amber-300">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden /> {w}
        </p>
      ))}

      <ol className="mt-5 space-y-5 border-t border-white/5 pt-5">
        {plan.meals.map((m, i) => (
          <li key={i}>
            <div className="flex items-baseline gap-2">
              <h3 className="font-semibold text-neutral-50">{m.name}</h3>
              {m.time && <span className="text-sm text-lime-300 tabular-nums">{m.time}</span>}
              <span className="ml-auto shrink-0 text-sm text-neutral-400 tabular-nums">
                {m.total.kcal} kcal · {m.total.p} g P
              </span>
            </div>
            {m.why && <p className="text-sm text-neutral-500">{m.why}</p>}
            <ul className="mt-2 space-y-1.5">
              {m.items.map((it, k) => (
                <li key={k} className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 text-neutral-200">{it.name}</span>
                  <span className="shrink-0 text-right font-medium text-neutral-50 tabular-nums">{it.portion}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}
