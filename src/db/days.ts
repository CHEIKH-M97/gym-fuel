import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './schema'
import type { DayType } from './types'

/** Days without a stored type count as training days. */
export const DEFAULT_DAY_TYPE: DayType = 'training'

export async function setDayType(date: string, dayType: DayType): Promise<void> {
  await db.days.put({ date, dayType })
}

export function useDayType(date: string): DayType {
  return useLiveQuery(() => db.days.get(date), [date])?.dayType ?? DEFAULT_DAY_TYPE
}
