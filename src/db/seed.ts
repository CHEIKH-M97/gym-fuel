import type { Transaction } from 'dexie'
import type { DayInfo, DayType, Entry, Food, MealTemplate, MealType } from './types'
import { kcalOf } from '../lib/macros'

// [name, serving label, P, C, F, grams per serving?]  (kcal = 4P + 4C + 9F)
type FoodRow = [string, string, number, number, number, number?]

const FOODS: FoodRow[] = [
  ['Egg', '1 egg', 6, 0.5, 5],
  ['Egg XL', '1 egg', 7.5, 0.5, 6],
  ['Skyr Délice', '1 pot', 8, 3, 0],
  ['Protein drink Délice', '1 bottle', 24, 13, 0.5],
  ['Protein biscuit', '1 biscuit', 24, 45, 20],
  ['Canned tuna (drained)', '1 can', 25, 0, 6],
  ['Chicken breast (cooked)', '100 g', 31, 0, 4, 100],
  ['Escalope (pan-cooked)', '100 g', 30, 0, 6, 100],
  ['Roasted chicken', '1/2 chicken', 55, 0, 25],
  ['Kebab / burger patty', '100 g', 25, 0, 18, 100],
  ['Meatballs (kefta)', '100 g', 17, 5, 15, 100],
  ['Beef/lamb (stewed)', '100 g', 26, 0, 15, 100],
  ['Tuna patty (fried)', '1 patty', 9, 8, 9],
  ['White rice (cooked)', '100 g', 2.7, 28, 0.3, 100],
  ['Pasta with sauce (cooked)', '100 g', 5, 30, 4, 100],
  ['Potatoes (boiled)', '100 g', 2, 17, 0.1, 100],
  ['Fries', '100 g', 3.4, 41, 15, 100],
  ['White baguette', '1/2 baguette', 10, 65, 2],
  ['Black bread', '100 g', 9, 45, 3, 100],
  ['Oats', '50 g', 6.5, 30, 3.5, 50],
  ['Granola', '50 g', 5, 32, 8, 50],
  ['Zamit', '70 g (bowl)', 7, 50, 2, 70],
  ['Olive oil', '1 tbsp', 0, 0, 14],
  ['Milk', '1 glass (250 ml)', 8, 12, 4],
  ['Date', '1 date', 0.2, 6, 0],
  ['Apple', '1 apple', 0.5, 25, 0.3],
  ['Orange', '1 orange', 1.2, 15, 0.2],
  ['Banana', '1 banana', 1.3, 27, 0.4],
  ['Pomegranate', '100 g', 1.7, 19, 1.2, 100],
  ['Salad (no oil)', '1 bowl', 1.5, 6, 0.3],
  ['Chicken soup', '1 bowl', 10, 10, 5],
  ['Ojja', '1 plate', 20, 12, 32],
  ['Chapati / libanais chicken', '1 sandwich', 30, 55, 18],
  ['Malfouf escalope + 2 eggs', '1 sandwich', 24, 60, 22],
  ['Small tuna & egg sandwich', '1 sandwich', 16, 40, 16],
  ['Brik', '1 piece', 3, 10, 7],
  ['Sashimi', '1 piece', 5, 0, 2],
  ['Nigiri', '1 piece', 3, 8, 1],
  ['Sugar', '1 tsp', 0, 4, 0],
  ['Creatine', '1 dose', 0, 0, 0],
]

// Short names used in the meal log → full library names.
const ALIASES: Record<string, string> = {
  Skyr: 'Skyr Délice',
  'Protein drink': 'Protein drink Délice',
  'Canned tuna': 'Canned tuna (drained)',
  'Chicken breast': 'Chicken breast (cooked)',
  Escalope: 'Escalope (pan-cooked)',
  'Beef/lamb': 'Beef/lamb (stewed)',
  Meatballs: 'Meatballs (kefta)',
  'Tuna patty': 'Tuna patty (fried)',
  'White rice': 'White rice (cooked)',
  Pasta: 'Pasta with sauce (cooked)',
  Potatoes: 'Potatoes (boiled)',
  Salad: 'Salad (no oil)',
}

type LogItem = [string, number]
interface LogDay {
  date: string
  dayType: DayType
  meals: [MealType, LogItem[]][]
}

const LOG: LogDay[] = [
  {
    date: '2026-12-01',
    dayType: 'training',
    meals: [
      ['dinner', [['Chicken soup', 1], ['Roasted chicken', 1], ['White rice', 2], ['Salad', 1], ['Fries', 1]]],
    ],
  },
  {
    date: '2026-12-02',
    dayType: 'training',
    meals: [
      ['breakfast', [['Egg', 3]]],
      ['lunch', [['Malfouf escalope + 2 eggs', 1]]],
      ['snack', [['Protein drink', 1]]],
      ['pregym', [['Date', 4], ['Apple', 1]]],
      ['dinner', [['Pasta', 3], ['Chicken breast', 0.5], ['Egg', 3], ['Canned tuna', 1], ['Brik', 3], ['Pomegranate', 1]]],
    ],
  },
  {
    date: '2026-12-03',
    dayType: 'training',
    meals: [
      ['breakfast', [['Egg', 3], ['Granola', 1], ['Milk', 1]]],
      ['lunch', [['Roasted chicken', 1], ['Pasta', 3.5], ['Salad', 1]]],
      ['pregym', [['Date', 3], ['Orange', 1]]],
      ['postgym', [['Protein drink', 1]]],
      ['dinner', [['Escalope', 1.8], ['White rice', 2]]],
    ],
  },
  {
    date: '2026-12-04',
    dayType: 'rest',
    meals: [
      ['breakfast', [['Egg', 3], ['Skyr', 1], ['Pomegranate', 1]]],
      ['lunch', [['Pasta', 3], ['Beef/lamb', 0.5], ['Escalope', 1.9]]],
      ['snack', [['Protein biscuit', 0.5], ['Skyr', 1], ['Date', 3]]],
      ['dinner', [['Ojja', 1], ['White baguette', 1]]],
    ],
  },
  {
    date: '2026-12-05',
    dayType: 'training',
    meals: [
      ['breakfast', [['Skyr', 3], ['Apple', 1], ['Date', 2]]],
      ['lunch', [['Chicken breast', 1.4], ['Potatoes', 2.5]]],
      ['postgym', [['Egg XL', 4], ['White rice', 2], ['Protein drink', 1]]],
      ['dinner', [['Chicken breast', 1.1], ['Potatoes', 1.5], ['White baguette', 0.67]]],
    ],
  },
  {
    date: '2026-12-06',
    dayType: 'rest',
    meals: [
      ['breakfast', [['Zamit', 1], ['Pomegranate', 0.6], ['Skyr', 2], ['Date', 2]]],
      ['snack', [['Date', 4]]],
      ['lunch', [['White rice', 3], ['Meatballs', 1.8]]],
      ['snack', [['Small tuna & egg sandwich', 1]]],
      ['dinner', [['Tuna patty', 3], ['Salad', 1], ['Canned tuna', 1]]],
    ],
  },
]

const TEMPLATES: { name: string; meal: MealType; items: LogItem[] }[] = [
  { name: 'Eggs & skyr breakfast', meal: 'breakfast', items: [['Egg', 3], ['Skyr', 2]] },
  { name: 'Zamit bowl', meal: 'breakfast', items: [['Zamit', 1], ['Pomegranate', 0.6], ['Skyr', 2], ['Date', 2]] },
  { name: 'Pre-gym fuel', meal: 'pregym', items: [['Date', 3], ['Orange', 1]] },
]

// Rough clock time per meal so seeded entries sort in a natural order.
const MEAL_HOUR: Record<MealType, number> = {
  breakfast: 8,
  lunch: 13,
  snack: 15,
  pregym: 16,
  postgym: 19,
  dinner: 21,
}

/** Build all seed rows. Food ids are assigned explicitly (1..N) so entries can reference them. */
export function buildSeed(now = Date.now()) {
  const foods: Food[] = FOODS.map(([name, servingLabel, p, c, f, grams], i) => ({
    id: i + 1,
    name,
    servingLabel,
    p,
    c,
    f,
    ...(grams ? { gramsPerServing: grams } : {}),
    source: 'seed',
    createdAt: now,
    updatedAt: now,
  }))
  const byName = new Map(foods.map((f) => [f.name, f]))
  const find = (name: string): Food => {
    const food = byName.get(ALIASES[name] ?? name)
    if (!food) throw new Error(`Seed: unknown food "${name}"`)
    return food
  }

  const entries: Entry[] = []
  const days: DayInfo[] = []
  for (const day of LOG) {
    days.push({ date: day.date, dayType: day.dayType })
    day.meals.forEach(([meal, items], mealIdx) => {
      items.forEach(([name, qty], itemIdx) => {
        const food = find(name)
        // Midnight in Tunis (UTC+1) + the meal's typical hour, for a natural order.
        const createdAt =
          Date.parse(`${day.date}T00:00:00+01:00`) + MEAL_HOUR[meal] * 3_600_000 + mealIdx * 60_000 + itemIdx * 1000
        entries.push({
          date: day.date,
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
        })
      })
    })
  }

  const templates: MealTemplate[] = TEMPLATES.map((t) => ({
    name: t.name,
    meal: t.meal,
    items: t.items.map(([name, qty]) => ({ foodId: find(name).id!, qty })),
    createdAt: now,
  }))

  return { foods, entries, days, templates }
}

export function populate(tx: Transaction) {
  const { foods, entries, days, templates } = buildSeed()
  tx.table('foods').bulkAdd(foods)
  tx.table('entries').bulkAdd(entries)
  tx.table('days').bulkAdd(days)
  tx.table('templates').bulkAdd(templates)
}
