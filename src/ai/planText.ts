import type { MealPlan, PlanMacros } from '../db/types'

const macros = (t: PlanMacros) => `${t.kcal} kcal, P ${t.p}, C ${t.c}, F ${t.f}`

/** A meal plan as plain text, for the model's history. */
export function planText(plan: MealPlan): string {
  const meals = plan.meals.map(
    (m) => `${m.name}${m.time ? ` (${m.time})` : ''}: ${m.items.map((i) => `${i.name} ${i.portion}`).join(', ')} = ${macros(m.total)}`,
  )
  return [`${plan.title} (${plan.dayType} day)`, ...meals, `Day total: ${macros(plan.total)}. Target: ${macros(plan.target)}.`, ...plan.warnings].join('\n')
}
