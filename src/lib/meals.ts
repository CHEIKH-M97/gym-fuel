import type { MealType } from '../db/types'

/** Best-guess meal for the current hour (Africa/Tunis). Pre/post-gym are picked by hand. */
export function mealForHour(hour: number): MealType {
  if (hour >= 5 && hour < 11) return 'breakfast'
  if (hour >= 11 && hour < 15) return 'lunch'
  if (hour >= 15 && hour < 19) return 'snack'
  if (hour >= 19 && hour < 23) return 'dinner'
  return 'snack'
}
