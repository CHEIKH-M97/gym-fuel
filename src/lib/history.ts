import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { getSetting } from '../db/settings'
import { dayTypeFor } from '../db/days'
import type { DayType, Target } from '../db/types'
import { addDays } from './dates'
import { sumEntries, type Totals } from './macros'

export interface DaySummary {
  date: string
  dayType: DayType
  target: Target
  totals: Totals
  /** Number of logged entries; 0 = nothing logged that day. */
  count: number
}

/** One summary per calendar day from `today - (days - 1)` to `today`, oldest first. */
export function useHistory(today: string, days: number): DaySummary[] | undefined {
  return useLiveQuery(async () => {
    const start = addDays(today, -(days - 1))
    const [entries, dayRows, targets, pushConfig] = await Promise.all([
      db.entries.where('date').between(start, today, true, true).toArray(),
      db.days.where('date').between(start, today, true, true).toArray(),
      getSetting('targets'),
      getSetting('pushConfig'),
    ])
    const types = new Map(dayRows.map((d) => [d.date, d.dayType]))
    return Array.from({ length: days }, (_, i) => {
      const date = addDays(start, i)
      const dayEntries = entries.filter((e) => e.date === date)
      const dayType = dayTypeFor(date, types.get(date), pushConfig.gym)
      return { date, dayType, target: targets[dayType], totals: sumEntries(dayEntries), count: dayEntries.length }
    })
  }, [today, days])
}
