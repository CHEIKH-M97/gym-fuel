import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './schema'
import type { Entry, Food, MealTemplate, MealType, TemplateItem } from './types'
import { kcalOf, ZERO, type Totals } from '../lib/macros'
import { addDays } from '../lib/dates'

/** Snapshot a food into a log entry (per-serving macros + qty). */
export function entryFromFood(food: Food, qty: number, meal: MealType, date: string, createdAt = Date.now()): Entry {
  return {
    date,
    meal,
    foodId: food.id,
    name: food.name,
    servingLabel: food.servingLabel,
    qty,
    p: food.p,
    c: food.c,
    f: food.f,
    kcal: kcalOf(food),
    createdAt,
  }
}

/** Log one food. Returns the new entry ids (for undo). */
export async function logFood(food: Food, qty: number, meal: MealType, date: string): Promise<number[]> {
  const id = await db.entries.add(entryFromFood(food, qty, meal, date))
  return [id as number]
}

/** Log bread eaten with a dish, in half baguettes. Uses the library's baguette when there is one. */
export async function logBread(halves: number, meal: MealType, date: string): Promise<number[]> {
  const food = await db.foods.where('name').equals('White baguette').first()
  // Official Tunisian values for 125 g, if the user removed the baguette from the library.
  const bread = food ?? { name: 'White baguette', servingLabel: '1/2 baguette', p: 11, c: 65, f: 4, source: 'seed', createdAt: 0, updatedAt: 0 }
  return logFood(bread, halves, meal, date)
}

/** Log every item of a favorite. Foods deleted since are skipped. */
export async function logTemplate(t: MealTemplate, meal: MealType, date: string): Promise<number[]> {
  const foods = await db.foods.bulkGet(t.items.map((i) => i.foodId))
  const now = Date.now()
  const entries = t.items.flatMap((item, i) => {
    const food = foods[i]
    return food ? [entryFromFood(food, item.qty, meal, date, now + i)] : []
  })
  const ids = await db.entries.bulkAdd(entries, { allKeys: true })
  return ids as number[]
}

export async function deleteEntries(ids: number[]): Promise<void> {
  await db.entries.bulkDelete(ids)
}

export function itemsTotals(items: TemplateItem[], foodsById: Map<number, Food>): Totals {
  return items.reduce((acc, item) => {
    const f = foodsById.get(item.foodId)
    if (!f) return acc
    return {
      kcal: acc.kcal + kcalOf(f) * item.qty,
      p: acc.p + f.p * item.qty,
      c: acc.c + f.c * item.qty,
      f: acc.f + f.f * item.qty,
    }
  }, ZERO)
}

export interface RecentFood {
  food: Food
  /** Quantity used the last time this food was logged. */
  lastQty: number
}

/** Foods logged in the last 30 days, most recent first, with their last quantity. */
export function useRecentFoods(today: string, limit = 8): RecentFood[] {
  return (
    useLiveQuery(async () => {
      const entries = await db.entries.where('date').aboveOrEqual(addDays(today, -30)).toArray()
      entries.sort((a, b) => b.createdAt - a.createdAt)
      const seen = new Map<number, number>()
      for (const e of entries) {
        if (e.foodId !== undefined && !seen.has(e.foodId)) seen.set(e.foodId, e.qty)
        if (seen.size >= limit) break
      }
      const foods = await db.foods.bulkGet([...seen.keys()])
      return foods.flatMap((food) => (food ? [{ food, lastQty: seen.get(food.id!)! }] : []))
    }, [today, limit]) ?? []
  )
}

// ---- Foods ----

export type FoodDraft = Omit<Food, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }

/** "100 g", "70 g (bowl)" → 100, 70. Anything else → undefined. */
export function gramsFromLabel(label: string): number | undefined {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*g(?![a-z])/i.exec(label)
  return m ? Number(m[1].replace(',', '.')) : undefined
}

export async function saveFood(draft: FoodDraft): Promise<Food> {
  const now = Date.now()
  const existing = draft.id !== undefined ? await db.foods.get(draft.id) : undefined
  const food: Food = existing
    ? { ...existing, ...draft, id: existing.id, updatedAt: now }
    : { ...draft, createdAt: now, updatedAt: now }
  if (food.kcal === undefined) delete food.kcal
  const grams = gramsFromLabel(food.servingLabel)
  if (grams) food.gramsPerServing = grams
  else delete food.gramsPerServing
  food.id = (await db.foods.put(food)) as number
  return food
}

/** Favorites that would lose an item if this food is deleted. */
export async function templatesUsingFood(foodId: number): Promise<MealTemplate[]> {
  return (await db.templates.toArray()).filter((t) => t.items.some((i) => i.foodId === foodId))
}

/**
 * Delete a food. Past log entries keep their own copy of the macros, so history is unchanged.
 * The food is removed from favorites; favorites left empty are deleted.
 */
export async function deleteFood(foodId: number): Promise<void> {
  await db.transaction('rw', db.foods, db.templates, async () => {
    await db.foods.delete(foodId)
    for (const t of await templatesUsingFood(foodId)) {
      const items = t.items.filter((i) => i.foodId !== foodId)
      if (items.length) await db.templates.update(t.id!, { items })
      else await db.templates.delete(t.id!)
    }
  })
}

// ---- Favorites (meal templates) ----

export type TemplateDraft = Pick<MealTemplate, 'name' | 'items'> & { id?: number; meal?: MealType }

export async function saveTemplate(draft: TemplateDraft): Promise<void> {
  if (draft.id !== undefined) await db.templates.update(draft.id, { name: draft.name, items: draft.items })
  else await db.templates.add({ name: draft.name, items: draft.items, meal: draft.meal, createdAt: Date.now() })
}

export async function deleteTemplate(id: number): Promise<void> {
  await db.templates.delete(id)
}
