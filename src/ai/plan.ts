import { db } from '../db/schema'
import { getSetting } from '../db/settings'
import { dayTypeFor } from '../db/days'
import type { Entry, Food } from '../db/types'
import { addDays } from '../lib/dates'
import { kcalOf, sumEntries, ZERO, type Totals } from '../lib/macros'
import type { ToolCall, ToolDef } from './types'

const num = (description: string) => ({ type: 'number', description })

/** Language models add up badly, so the app does the math for meal plans. */
export const CHECK_PLAN: ToolDef = {
  name: 'check_plan',
  description:
    'Add up a meal plan and compare it with the targets. Always call it before sending a meal plan. ' +
    'The user does not see it, and nothing is logged.',
  internal: true,
  parameters: {
    type: 'object',
    properties: {
      day_type: { type: 'string', enum: ['training', 'rest'], description: 'Which targets to use.' },
      rest_of_today: { type: 'boolean', description: 'true when the plan covers only the rest of today: what was eaten already counts too.' },
      only_recent_foods: { type: 'boolean', description: 'true when the user wants only foods they ate in the last 7 days.' },
      items: {
        type: 'array',
        description: 'Every food in the plan.',
        items: {
          type: 'object',
          properties: {
            meal: { type: 'string', description: 'Meal it belongs to, e.g. "Lunch".' },
            name: { type: 'string' },
            food_id: { type: 'integer', description: 'id from the food library, when it has one.' },
            serving_label: { type: 'string', description: 'One serving, e.g. "100 g".' },
            qty: num('Number of servings.'),
            protein_g: num('Protein per serving, grams.'),
            carbs_g: num('Carbs per serving, grams.'),
            fat_g: num('Fat per serving, grams.'),
          },
          required: ['meal', 'name', 'serving_label', 'qty', 'protein_g', 'carbs_g', 'fat_g'],
        },
      },
    },
    required: ['day_type', 'items'],
  },
}

/** Days before today that count as "recent". */
export const RECENT_DAYS = 7

export interface RecentFood {
  foodId?: number
  name: string
  servingLabel: string
  kcal: number
  p: number
  c: number
  f: number
  times: number
  lastDate: string
}

const norm = (s: string) => s.trim().toLowerCase()

/** The different foods in these entries, most often eaten first. */
export function recentFoods(entries: Entry[]): RecentFood[] {
  const map = new Map<string, RecentFood>()
  for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date))) {
    const key = `${norm(e.name)}|${norm(e.servingLabel)}`
    const { name, servingLabel, kcal, p, c, f } = e
    map.set(key, { foodId: e.foodId, name, servingLabel, kcal, p, c, f, times: (map.get(key)?.times ?? 0) + 1, lastDate: e.date })
  }
  return [...map.values()].sort((a, b) => b.times - a.times || b.lastDate.localeCompare(a.lastDate))
}

/** How far off a plan may be. */
const KCAL_TOLERANCE = 75
const PROTEIN_TOLERANCE = 5
/** After this many checks in one turn the model has to answer with what it has. */
const MAX_CHECKS = 3

/** Runs a check_plan call. `checks` = how many times it has been called this turn, this one included. */
export async function checkPlan(call: ToolCall, today: string, checks: number): Promise<unknown> {
  const raw = Array.isArray(call.args.items) ? (call.args.items as Record<string, unknown>[]) : []
  if (!raw.length) return { error: 'Needs the plan’s items.' }
  const [targets, pushConfig, todayRow, week, foods] = await Promise.all([
    getSetting('targets'),
    getSetting('pushConfig'),
    db.days.get(today),
    db.entries.where('date').between(addDays(today, -RECENT_DAYS), today, true, true).toArray(),
    db.foods.toArray(),
  ])
  const type =
    call.args.day_type === 'training' || call.args.day_type === 'rest'
      ? call.args.day_type
      : dayTypeFor(today, todayRow?.dayType, pushConfig.gym)
  const target = targets[type]
  const recent = recentFoods(week)
  const items = raw.slice(0, 60).map((it) => planItem(it, foods, recent))

  const meals = [...new Set(items.map((i) => i.meal))].map((meal) => {
    const own = items.filter((i) => i.meal === meal)
    return { meal, items: own.map((i) => ({ name: `${i.qty} × ${i.name} (${i.servingLabel})`, ...rounded(i.totals) })), total: rounded(add(own.map((i) => i.totals))) }
  })
  const eaten = call.args.rest_of_today === true ? sumEntries(week.filter((e) => e.date === today)) : ZERO
  const plan = add(items.map((i) => i.totals))
  const day = add([eaten, plan])

  const fixes: string[] = []
  const over = Math.round(day.kcal - target.kcal)
  if (over > KCAL_TOLERANCE) fixes.push(`${over} kcal over the target: make some portions smaller.`)
  if (over < -KCAL_TOLERANCE) fixes.push(`${-over} kcal under the target: add or enlarge portions.`)
  const short = Math.round(target.p - day.p)
  if (short > PROTEIN_TOLERANCE) fixes.push(`${short} g short on protein: swap in more protein.`)
  if (call.args.only_recent_foods === true) {
    const other = items.filter((i) => !i.recent).map((i) => i.name)
    if (other.length) fixes.push(`Not eaten in the last ${RECENT_DAYS} days, replace: ${[...new Set(other)].join(', ')}.`)
  }

  return {
    result: fixes.length ? 'not_ok' : 'ok',
    meals,
    ...(eaten.kcal ? { already_eaten_today: rounded(eaten) } : {}),
    day_total: rounded(day),
    target: { kcal: target.kcal, p: target.p, c: target.c, f: target.f },
    ...(fixes.length ? { problems: fixes } : {}),
    next: !fixes.length
      ? 'Send the plan now. Copy these numbers exactly.'
      : checks >= MAX_CHECKS
        ? 'Send the plan now with these numbers, and tell the user plainly what is off.'
        : 'Change the plan and call check_plan again.',
  }
}

interface PlanItem {
  meal: string
  name: string
  servingLabel: string
  qty: number
  totals: Totals
  recent: boolean
}

/** Known foods use the app's own numbers instead of the model's. */
function planItem(it: Record<string, unknown>, foods: Food[], recent: RecentFood[]): PlanItem {
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(Number(v), 0) : 0)
  const name = String(it.name ?? '').trim() || 'Food'
  const serving = String(it.serving_label ?? '').trim() || '1 serving'
  const same = (x: { name: string; servingLabel: string }) => norm(x.name) === norm(name) && norm(x.servingLabel) === norm(serving)
  const eaten = recent.find(same)
  const food = (it.food_id != null && foods.find((f) => f.id === Number(it.food_id))) || (eaten ? undefined : foods.find(same))
  const known = food ? { ...food, kcal: kcalOf(food) } : eaten
  const per = known ?? { p: n(it.protein_g), c: n(it.carbs_g), f: n(it.fat_g) }
  const qty = n(it.qty) || 1
  const label = known?.name ?? name
  return {
    meal: String(it.meal ?? '').trim() || 'Meal',
    name: label,
    servingLabel: known?.servingLabel ?? serving,
    qty,
    totals: { kcal: kcalOf(per) * qty, p: per.p * qty, c: per.c * qty, f: per.f * qty },
    recent: recent.some((r) => norm(r.name) === norm(label) || (food?.id !== undefined && r.foodId === food.id)),
  }
}

const add = (all: Totals[]) =>
  all.reduce((a, t) => ({ kcal: a.kcal + t.kcal, p: a.p + t.p, c: a.c + t.c, f: a.f + t.f }), ZERO)

const rounded = (t: Totals) => ({ kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f) })
