import { useEffect, useState } from 'react'
import { todayISO } from './dates'

/**
 * Today's date (Africa/Tunis) that rolls over at midnight, including when the
 * installed app is resumed from the background the next morning.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayISO)
  useEffect(() => {
    const check = () => setToday(todayISO())
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
