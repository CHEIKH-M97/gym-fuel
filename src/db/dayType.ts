// No React here: used by the service worker as well.
import { db } from './schema'
import { getSetting } from './settingsStore'
import type { DayType } from './types'
import { isGymDay, type GymConfig } from '../push/schedule.ts'

/** Used when there's no gym schedule and the day wasn't set by hand. */
export const DEFAULT_DAY_TYPE: DayType = 'training'

/** A type set by hand wins; otherwise gym days are training days and the rest are rest days. */
export function dayTypeFor(date: string, stored: DayType | undefined, gym: GymConfig): DayType {
  if (stored) return stored
  if (gym.enabled) return isGymDay(gym, date) ? 'training' : 'rest'
  return DEFAULT_DAY_TYPE
}

export async function getDayType(date: string): Promise<DayType> {
  const [row, cfg] = await Promise.all([db.days.get(date), getSetting('pushConfig')])
  return dayTypeFor(date, row?.dayType, cfg.gym)
}
