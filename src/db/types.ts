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
  /** Set for the built-in Tunisian dishes (data/tunisianDishes.ts). */
  dishId?: string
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

// ---- Coach chat ----

/** One food line inside an AI log proposal. Macros are per serving, like Entry. */
export interface ProposalItem {
  name: string
  /** Set when the item is a food from the library. */
  foodId?: number
  servingLabel: string
  qty: number
  p: number
  c: number
  f: number
  /** Explicit kcal per serving (barcode foods); otherwise 4P + 4C + 9F. */
  kcal?: number
  /** The coach's original numbers, kept to notice when the user corrects them. */
  ai?: { p: number; c: number; f: number }
}

/** A dish whose numbers the user corrected on a log card. */
export interface DishMemory {
  name: string
  servingLabel: string
  p: number
  c: number
  f: number
  at: number
}

/** A quick question from the coach with tappable answers. */
export interface ChatQuestion {
  text: string
  options: string[]
}

/** An editable "log this?" card the AI put in the chat. Nothing is logged until the user confirms. */
export interface LogProposal {
  /** The model's function-call id (or a generated one). */
  callId: string
  date: string
  meal: MealType
  items: ProposalItem[]
  status: 'pending' | 'logged' | 'dismissed'
  /** Entries created when the card was confirmed (for undo). */
  entryIds?: number[]
  /** A newer card corrects this one. */
  replaced?: boolean
  /** An already-logged card this one corrects: confirming removes that card's entries first. */
  replaces?: { messageId: number; callId: string }
}

/** An exercise GIF the user added from their own files. Stays on this phone (not in backups). */
export interface ExerciseGif {
  /** Exercise number, like "0025". */
  id: string
  data: ArrayBuffer
  type: string
  addedAt: number
}

/** A meal plan the coach made. Portions and totals come from the app, not from the model. */
export interface MealPlan {
  title: string
  dayType: DayType
  meals: PlanMeal[]
  /** The whole day, including anything already eaten. */
  total: PlanMacros
  target: PlanMacros
  /** Set when the plan covers only the rest of today. */
  eaten?: PlanMacros
  /** What the app found wrong with it, in plain words. */
  warnings: string[]
}

export interface PlanMeal {
  name: string
  time?: string
  /** Why this meal, in a few words. */
  why?: string
  items: ({ name: string; portion: string } & PlanMacros)[]
  total: PlanMacros
}

export interface PlanMacros {
  kcal: number
  p: number
  c: number
  f: number
}

export interface ChatMessage {
  id?: number
  role: 'user' | 'assistant'
  text: string
  /** User photo, already resized: a JPEG data URL. */
  image?: string
  proposals?: LogProposal[]
  question?: ChatQuestion
  plan?: MealPlan
  /** "provider:model" that produced an assistant message, and its native transcript (replayed to the same model only). */
  provider?: string
  raw?: unknown[]
  createdAt: number
}
