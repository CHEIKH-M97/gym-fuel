import { db } from './schema'
import { getSetting, setSetting } from './settingsStore'
import { dishById, TUNISIAN_DISHES, type TunisianDish } from '../data/tunisianDishes'
import { kcalOf } from '../lib/macros'
import type { Food } from './types'

/** Raise this when dishes are added to TUNISIAN_DISHES, so existing installs get them too. */
const DISH_PACK = 1

/**
 * Adds the Tunisian dishes to the food library once (new installs, updates, and after restoring an older backup).
 * Dishes the user deleted are not added again.
 */
export async function ensureDishes(): Promise<void> {
  await db.transaction('rw', db.foods, db.settings, async () => {
    if ((await getSetting('dishPack')) >= DISH_PACK) return
    const have = new Set((await db.foods.toArray()).map((f) => f.dishId))
    const now = Date.now()
    await db.foods.bulkAdd(
      TUNISIAN_DISHES.filter((d) => !have.has(d.id)).map((d) => ({
        name: d.name,
        servingLabel: d.servingLabel,
        ...d.normal,
        source: 'seed' as const,
        dishId: d.id,
        createdAt: now,
        updatedAt: now,
      })),
    )
    await setSetting('dishPack', DISH_PACK)
  })
}

export const DISH_VERSIONS = ['light', 'normal', 'rich'] as const
export type DishVersion = (typeof DISH_VERSIONS)[number]

export const dishOf = (food: Food): TunisianDish | undefined => dishById(food.dishId)

/**
 * A lighter or richer version of a dish in the library. Scales the food's own numbers, so a dish the user
 * has adjusted to their home cooking stays adjusted.
 */
export function dishVersion(food: Food, dish: TunisianDish, version: DishVersion): Food {
  if (version === 'normal') return food
  const scale = (key: 'p' | 'c' | 'f') => {
    const ratio = dish.normal[key] > 0 ? dish[version][key] / dish.normal[key] : 1
    return Math.round(food[key] * ratio * 10) / 10
  }
  return {
    ...food,
    name: `${food.name} (${version})`,
    p: scale('p'),
    c: scale('c'),
    f: scale('f'),
    ...(food.kcal !== undefined ? { kcal: Math.round((food.kcal * kcalOf(dish[version])) / kcalOf(dish.normal)) } : {}),
  }
}
