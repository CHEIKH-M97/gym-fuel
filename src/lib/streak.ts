import { db } from '../db/schema'
import { getSetting } from '../db/settings'
import type { DayType, Targets } from '../db/types'
import { dayTypeFor } from '../db/dayType'
import { addDays } from './dates'

export interface Streak {
  /** Consecutive days with protein ≥ target. */
  days: number
  /** Whether today is already part of the streak. */
  todayHit: boolean
}

/**
 * Pure streak calculation. Counts back from today if today's protein target is
 * already hit, otherwise from yesterday (today is still in progress, so not
 * hitting it *yet* doesn't break the streak).
 */
export function computeStreak(
  proteinByDate: Map<string, number>,
  dayTypeOf: (date: string) => DayType,
  targets: Targets,
  today: string,
): Streak {
  const hit = (date: string) =>
    (proteinByDate.get(date) ?? 0) >= targets[dayTypeOf(date)].p
  const todayHit = hit(today)
  let date = todayHit ? today : addDays(today, -1)
  let days = 0
  while (hit(date)) {
    days++
    date = addDays(date, -1)
  }
  return { days, todayHit }
}

/** Reads the last year of entries and computes the protein streak. */
export async function loadStreak(today: string): Promise<Streak> {
  const since = addDays(today, -366)
  const [entries, days, targets, pushConfig] = await Promise.all([
    db.entries.where('date').between(since, today, true, true).toArray(),
    db.days.where('date').between(since, today, true, true).toArray(),
    getSetting('targets'),
    getSetting('pushConfig'),
  ])
  const protein = new Map<string, number>()
  for (const e of entries) protein.set(e.date, (protein.get(e.date) ?? 0) + e.p * e.qty)
  const dayTypes = new Map(days.map((d) => [d.date, d.dayType]))
  return computeStreak(protein, (d) => dayTypeFor(d, dayTypes.get(d), pushConfig.gym), targets, today)
}
