export const TIME_ZONE = 'Africa/Tunis'

const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** YYYY-MM-DD for the given instant, in Africa/Tunis. */
export function isoDate(d: Date = new Date()): string {
  return dateFmt.format(d)
}

export const todayISO = () => isoDate()

/** Add whole days to a YYYY-MM-DD string (calendar math, no time zone issues). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/** Current hour (0–23) in Africa/Tunis. */
export function tunisHour(d: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(d),
  )
}

/** "Sat 6 Dec" style label for a YYYY-MM-DD string. */
export function prettyDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

/** Whole days since an epoch-ms timestamp; null when the timestamp is 0 (never). */
export function daysSince(ts: number, now = Date.now()): number | null {
  return ts ? Math.floor((now - ts) / 86_400_000) : null
}
