export const MEALS = ['breakfast', 'lunch', 'snack', 'pregym', 'postgym', 'dinner'] as const
export type MealType = (typeof MEALS)[number]

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Snack',
  pregym: 'Pre-gym',
  postgym: 'Post-gym',
  dinner: 'Dinner',
}

export type DayType = 'training' | 'rest'

/** Macros per serving (grams) plus an optional explicit kcal value. */
export interface Macros {
  p: number
  c: number
  f: number
  /** Explicit kcal (e.g. from a barcode). When absent, kcal = 4P + 4C + 9F. */
  kcal?: number
}

export type FoodSource = 'seed' | 'custom' | 'barcode' | 'ai'

export interface Food extends Macros {
  id?: number
  name: string
  /** Human label for one serving, e.g. "1 egg", "100 g". */
  servingLabel: string
  /** Grams in one serving, when known (barcode foods, "100 g" servings). */
  gramsPerServing?: number
  source: FoodSource
  barcode?: string
  createdAt: number
  updatedAt: number
}

/**
 * One logged item. Macros are a per-serving SNAPSHOT copied from the food at
 * logging time, so editing a food later never rewrites history.
 * Totals = per-serving macros × qty.
 */
export interface Entry {
  id?: number
  /** Local date in Africa/Tunis, YYYY-MM-DD. */
  date: string
  meal: MealType
  foodId?: number
  name: string
  servingLabel: string
  qty: number
  p: number
  c: number
  f: number
  /** kcal per serving (already resolved: explicit or 4P+4C+9F). */
  kcal: number
  createdAt: number
}

export interface TemplateItem {
  foodId: number
  qty: number
}

export interface MealTemplate {
  id?: number
  name: string
  items: TemplateItem[]
  /** Optional default meal for one-tap logging. */
  meal?: MealType
  createdAt: number
}

export interface DayInfo {
  date: string
  dayType: DayType
}

export interface Target {
  kcal: number
  p: number
  c: number
  f: number
}

export type Targets = Record<DayType, Target>

export interface Reminder {
  id?: number
  label: string
  /** "HH:mm" in Africa/Tunis. */
  time: string
  /** 0 = Sunday … 6 = Saturday. */
  days: number[]
  enabled: boolean
}

export interface SettingRow {
  key: string
  value: unknown
}
