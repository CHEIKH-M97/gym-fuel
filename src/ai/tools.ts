import { MEALS, type Food, type LogProposal, type MealType, type ProposalItem } from '../db/types'
import type { ToolCall, ToolDef } from './types'

const num = (description: string) => ({ type: 'number', description })

/** The only write the model can make: an editable card the user must confirm. */
export const PROPOSE_LOG: ToolDef = {
  name: 'propose_log',
  description:
    'Show the user an editable "log this meal" card in the chat. Nothing is saved until the user taps Log on the card. ' +
    'Call once per meal the user ate or is about to eat.',
  parameters: {
    type: 'object',
    properties: {
      meal: { type: 'string', enum: [...MEALS], description: 'Which meal of the day this is.' },
      date: { type: 'string', description: 'YYYY-MM-DD. Omit for today.' },
      items: {
        type: 'array',
        description: 'One entry per food on the plate.',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Short food name, e.g. "Couscous with chicken".' },
            food_id: {
              type: 'integer',
              description: 'id from the food library when the item is a library food. Then qty counts that food’s servings.',
            },
            serving_label: { type: 'string', description: 'One serving, e.g. "1 plate (~350 g)" or "100 g".' },
            qty: num('Number of servings. Usually 1 for estimated items.'),
            protein_g: num('Protein per serving, grams.'),
            carbs_g: num('Carbs per serving, grams.'),
            fat_g: num('Fat per serving, grams.'),
          },
          required: ['name', 'serving_label', 'qty', 'protein_g', 'carbs_g', 'fat_g'],
        },
      },
    },
    required: ['meal', 'items'],
  },
}

export const COACH_TOOLS: ToolDef[] = [PROPOSE_LOG]

const round1 = (n: number) => Math.round(n * 10) / 10

function clampNum(v: unknown, max: number): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.min(Math.max(round1(n), 0), max) : 0
}

/**
 * Turn the model's propose_log arguments into a card. Library items take their
 * name and macros from the library, so they match the rest of the app.
 */
export function proposalFromCall(call: ToolCall, foodsById: Map<number, Food>, today: string, fallbackMeal: MealType): LogProposal {
  const a = call.args
  const meal = MEALS.includes(a.meal as MealType) ? (a.meal as MealType) : fallbackMeal
  const date = typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && a.date <= today ? a.date : today
  const rawItems = Array.isArray(a.items) ? (a.items as Record<string, unknown>[]) : []
  const items: ProposalItem[] = rawItems.slice(0, 20).flatMap((it): ProposalItem[] => {
    if (!it || typeof it !== 'object') return []
    const qty = clampNum(it.qty, 50) || 1
    const food = typeof it.food_id === 'number' || typeof it.food_id === 'string' ? foodsById.get(Number(it.food_id)) : undefined
    if (food) {
      return [{ name: food.name, foodId: food.id, servingLabel: food.servingLabel, qty, p: food.p, c: food.c, f: food.f }]
    }
    const name = String(it.name ?? '').trim().slice(0, 80)
    if (!name) return []
    return [
      {
        name,
        servingLabel: String(it.serving_label ?? '1 serving').trim().slice(0, 60) || '1 serving',
        qty,
        p: clampNum(it.protein_g, 300),
        c: clampNum(it.carbs_g, 500),
        f: clampNum(it.fat_g, 300),
      },
    ]
  })
  return { callId: call.id, date, meal, items, status: 'pending' }
}
