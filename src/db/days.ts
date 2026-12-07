import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './schema'
import { getDayType } from './dayType'
import type { DayType } from './types'

export { DEFAULT_DAY_TYPE, dayTypeFor, getDayType } from './dayType'

export async function setDayType(date: string, dayType: DayType): Promise<void> {
  await db.days.put({ date, dayType })
}

/** The day's type: set by hand, else from the gym schedule, else training. */
export function useDayType(date: string): DayType {
  return useLiveQuery(() => getDayType(date), [date]) ?? 'training'
}
