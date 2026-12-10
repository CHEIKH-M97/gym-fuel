import { db } from '../db/schema'
import { getSetting } from '../db/settings'
import { dayTypeFor } from '../db/days'
import type { Entry, Food, MealPlan, PlanMacros } from '../db/types'
import { addDays } from '../lib/dates'
import { kcalOf, sumEntries, ZERO, type Totals } from '../lib/macros'
import { perServing, portionStep, portionText } from '../lib/portion'
import type { ToolCall, ToolDef } from './types'

const num = (description: string) => ({ type: 'number', description })
const str = (description: string) => ({ type: 'string', description })

/** The model picks foods and rough portions; the app fine-tunes the portions and does all the math. */
export const PROPOSE_PLAN: ToolDef = {
  name: 'propose_plan',
  description:
    'Show the user a meal plan as a card. Use it for every plan of two or more meals, and to change one (send the whole plan again). ' +
    'You choose the foods and rough portions; the app then adjusts portions to hit the targets and adds everything up. Nothing is logged.',
  parameters: {
    type: 'object',
    properties: {
      reply: str('Your whole message to the user, shown above the card; write it here and nowhere else. 1 to 4 short sentences. If they asked a question or made a claim, answer it first (yes or no, why, and correct anything wrong). Otherwise the idea behind the plan. No totals and no food list.'),
      title: str('Short title, e.g. "Friday, exam + push day".'),
      day_type: { type: 'string', enum: ['training', 'rest'], description: 'Which targets to use.' },
      rest_of_today: { type: 'boolean', description: 'true when the plan covers only the rest of today: what was already eaten counts too.' },
      only_recent_foods: { type: 'boolean', description: 'true when the user wants only foods they ate in the last 7 days.' },
      custom_kcal: num('Only when the user explicitly asks for another calorie total.'),
      meals: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: str('e.g. "Breakfast", "Pre-gym", "Dinner".'),
            time: str('HH:mm'),
            gym: { type: 'string', enum: ['before', 'after'], description: 'Only for the last meal before the gym and the first one after it.' },
            why: str('Why this meal, at most 8 words.'),
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  food_id: { type: 'integer', description: 'id from the food library. Then only qty is needed.' },
                  qty: num('Number of servings.'),
                  fixed: { type: 'boolean', description: 'true when the user wants exactly this amount.' },
                  name: str('Only for foods not in the library.'),
                  serving_label: str('Only for foods not in the library: ONE serving, e.g. "100 g".'),
                  protein_g: num('For ONE serving, not times qty.'),
                  carbs_g: num('For ONE serving, not times qty.'),
                  fat_g: num('For ONE serving, not times qty.'),
                },
                required: ['qty'],
              },
            },
          },
          required: ['name', 'items'],
        },
      },
    },
    required: ['reply', 'title', 'day_type', 'meals'],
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

/** How far off a plan may be before the user is told. */
const KCAL_TOLERANCE = 100
const PROTEIN_TOLERANCE = 8
/** Protein worth having in the meal after training (ISSN: 20–40 g per dose). */
const POST_GYM_PROTEIN = 20
/** More fat than this right before training sits heavy. */
const PRE_GYM_FAT = 20
/** The app never plans a day below this. */
const MIN_KCAL = 1500

interface Item {
  meal: number
  name: string
  servingLabel: string
  /** Per serving. */
  per: Totals
  qty: number
  min: number
  max: number
  step: number
  recent: boolean
}

/** Runs a propose_plan call. null = no usable items. */
export async function buildPlan(call: ToolCall, today: string): Promise<{ plan: MealPlan } | null> {
  const a = call.args
  const [targets, pushConfig, todayRow, week, foods] = await Promise.all([
    getSetting('targets'),
    getSetting('pushConfig'),
    db.days.get(today),
    db.entries.where('date').between(addDays(today, -RECENT_DAYS), today, true, true).toArray(),
    db.foods.toArray(),
  ])
  const rawMeals = (Array.isArray(a.meals) ? (a.meals as Record<string, unknown>[]) : []).slice(0, 10)
  const recent = recentFoods(week)
  const items = rawMeals.flatMap((m, meal) =>
    (Array.isArray(m.items) ? (m.items as Record<string, unknown>[]) : []).slice(0, 12).flatMap((it) => planItem(it, meal, foods, recent) ?? []),
  )
  if (!items.length) return null

  const dayType = a.day_type === 'training' || a.day_type === 'rest' ? a.day_type : dayTypeFor(today, todayRow?.dayType, pushConfig.gym)
  let target: Totals = targets[dayType]
  if (Number(a.custom_kcal) > 0) {
    const kcal = Math.min(Math.max(Number(a.custom_kcal), MIN_KCAL), 5000)
    // Protein stays; carbs and fat scale with the calories.
    const scale = Math.max((kcal - 4 * target.p) / (target.kcal - 4 * target.p), 0.2)
    target = { kcal, p: target.p, c: target.c * scale, f: target.f * scale }
  }
  const eaten = a.rest_of_today === true ? sumEntries(week.filter((e) => e.date === today)) : ZERO
  const before = new Set(rawMeals.flatMap((m, i) => (m.gym === 'before' || /pre.?gym/i.test(String(m.name)) ? [i] : [])))
  const after = new Set(rawMeals.flatMap((m, i) => (m.gym === 'after' || /post.?gym/i.test(String(m.name)) ? [i] : [])))
  balance(items, { kcal: target.kcal - eaten.kcal, p: target.p - eaten.p, c: target.c - eaten.c, f: target.f - eaten.f }, before, after)

  const meals = rawMeals.flatMap((m, i) => {
    const own = items.filter((it) => it.meal === i)
    if (!own.length) return []
    const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max) || undefined
    return [
      {
        name: text(m.name, 40) ?? 'Meal',
        time: /^\d{1,2}:\d{2}$/.test(String(m.time ?? '').trim()) ? String(m.time).trim() : undefined,
        why: text(m.why, 90),
        items: own.map((it) => ({ name: it.name, portion: portionText(it.qty, it.servingLabel), ...rounded(total([it])) })),
        total: rounded(total(own)),
      },
    ]
  })
  const day = add(eaten, total(items))

  const warnings: string[] = []
  const diff = Math.round(day.kcal - target.kcal)
  if (Math.abs(diff) > KCAL_TOLERANCE) warnings.push(`${Math.abs(diff)} kcal ${diff > 0 ? 'over' : 'under'} your target.`)
  const short = Math.round(target.p - day.p)
  if (short > PROTEIN_TOLERANCE) warnings.push(`${short} g short on protein.`)
  for (const i of after) {
    const t = total(items.filter((it) => it.meal === i))
    if (t.kcal && t.p < POST_GYM_PROTEIN) warnings.push(`Only ${Math.round(t.p)} g protein after the gym (aim for 20–40 g).`)
  }
  for (const i of before) {
    const t = total(items.filter((it) => it.meal === i))
    if (t.f > PRE_GYM_FAT) warnings.push(`${Math.round(t.f)} g fat before the gym is heavy.`)
  }
  if (a.only_recent_foods === true) {
    const other = [...new Set(items.filter((i) => !i.recent).map((i) => i.name))]
    if (other.length) warnings.push(`Not eaten in the last ${RECENT_DAYS} days: ${other.join(', ')}.`)
  }

  return {
    plan: {
      title: String(a.title ?? '').trim().slice(0, 60) || 'Meal plan',
      dayType,
      meals,
      total: rounded(day),
      target: rounded(target),
      eaten: eaten.kcal ? rounded(eaten) : undefined,
      warnings,
    },
  }
}

/** Known foods use the app's own numbers instead of the model's. */
function planItem(it: Record<string, unknown>, meal: number, foods: Food[], recent: RecentFood[]): Item | null {
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(Number(v), 0) : 0)
  const byId = it.food_id != null ? foods.find((f) => f.id === Number(it.food_id)) : undefined
  const given = String(it.name ?? '').trim()
  if (!byId && !given) return null
  const serving = String(it.serving_label ?? '').trim() || '1 serving'
  const same = (x: { name: string; servingLabel: string }) => norm(x.name) === norm(given) && norm(x.servingLabel) === norm(serving)
  const known = byId ?? recent.find(same) ?? foods.find(same)
  const name = known?.name ?? given
  const servingLabel = known?.servingLabel ?? serving
  const qty = Math.min(n(it.qty) || 1, 30)
  const macros = known ?? perServing({ p: n(it.protein_g), c: n(it.carbs_g), f: n(it.fat_g) }, qty, servingLabel)
  const step = portionStep(qty, servingLabel)
  const fixed = it.fixed === true
  return {
    meal,
    name,
    servingLabel,
    per: { kcal: kcalOf(macros), p: macros.p, c: macros.c, f: macros.f },
    qty,
    min: fixed ? qty : Math.min(step, qty),
    max: fixed ? qty : Math.max(qty * 1.6, qty + step),
    step,
    recent: recent.some((r) => norm(r.name) === norm(name) || (byId !== undefined && r.foodId === byId.id)),
  }
}

/** Nudge portions, a step at a time, until the plan fits the targets as well as these foods allow. */
function balance(items: Item[], target: Totals, before: Set<number>, after: Set<number>): void {
  const start = items.map((i) => i.qty)
  const meals = new Set(items.map((i) => i.meal))
  const sq = (x: number) => x * x
  const cost = () => {
    const t = total(items)
    let c = sq(Math.max(Math.abs(t.kcal - target.kcal) - 25, 0) / 40)
    c += sq(Math.max(target.p - t.p, 0) / 4) + 0.5 * sq(Math.max(t.p - target.p - 20, 0) / 15)
    c += 0.3 * sq((t.c - target.c) / 40) + 0.3 * sq((t.f - target.f) / 15)
    for (const m of after) c += sq(Math.max(25 - total(items.filter((i) => i.meal === m)).p, 0) / 5)
    for (const m of before) c += sq(Math.max(total(items.filter((i) => i.meal === m)).f - 12, 0) / 5)
    for (const m of meals) c += 0.5 * sq(Math.max(total(items.filter((i) => i.meal === m)).p - 55, 0) / 10)
    // Stay close to what the coach chose: doubling a portion is worse than adding a bit to several.
    items.forEach((i, k) => (c += 0.05 * sq((i.qty - start[k]) / i.step) + 1.5 * sq((i.qty - start[k]) / start[k])))
    return c
  }
  const fits = (i: Item, d: number) => i.qty + d >= i.min - 1e-9 && i.qty + d <= i.max + 1e-9
  let best = cost()
  for (let round = 0; round < 40; round++) {
    let move: [Item, number][] | null = null
    const attempt = (m: [Item, number][]) => {
      if (!m.every(([i, d]) => fits(i, d))) return
      for (const [i, d] of m) i.qty += d
      const c = cost()
      for (const [i, d] of m) i.qty -= d
      if (c < best - 1e-6) {
        best = c
        move = m
      }
    }
    const steps = items.flatMap((i): [Item, number][] => [[i, i.step], [i, -i.step]])
    for (const s of steps) attempt([s])
    // Trades: a bit more of one food, a bit less of another.
    if (!move) for (const s of steps) for (const u of steps) if (s[0] !== u[0]) attempt([s, u])
    if (!move) return
    for (const [i, d] of move as [Item, number][]) i.qty += d
  }
}

const add = (a: Totals, b: Totals): Totals => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f })

const total = (items: Item[]): Totals =>
  items.reduce((t, i) => add(t, { kcal: i.per.kcal * i.qty, p: i.per.p * i.qty, c: i.per.c * i.qty, f: i.per.f * i.qty }), ZERO)

const rounded = (t: Totals): PlanMacros => ({ kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f) })
