// Runs in the service worker when a reminder arrives: rewrites the Worker's generic text with
// numbers from the local database. Nothing here leaves the phone.
import { db } from '../db/schema'
import { getSetting, setSetting } from '../db/settingsStore'
import { dayTypeFor } from '../db/dayType'
import { MEAL_LABELS, type Entry, type MealType } from '../db/types'
import { addDays, daysSince, todayISO } from '../lib/dates'
import { sumEntries } from '../lib/macros'

/** What happened to the last push that reached the service worker (for Settings → Reminders). */
export interface PushDiagnostics {
  at: number
  ms: number
  tag: string
  /** Where the message came from: the push data, or the notification iOS proposed. */
  source: 'data' | 'proposed' | 'none'
  result: 'personalized' | 'failed' | 'timeout'
  detail: string
}

export const recordPush = (d: PushDiagnostics) => setSetting('lastPush', d)

export interface IncomingNotification {
  title: string
  body: string
  /** "gf-<reminder id>" */
  tag?: string
}

const r = Math.round
const kcalLeftText = (left: number) => (left >= 0 ? `${r(left)} kcal left` : `${r(-left)} kcal over`)

const MEAL_OF: Partial<Record<string, MealType>> = {
  breakfast: 'breakfast',
  lunch: 'lunch',
  dinner: 'dinner',
  preGym: 'pregym',
  postGym: 'postgym',
}

/** Personalized title/body. Falls back to the original on any problem. */
export async function composeNotification(n: IncomingNotification): Promise<{ title: string; body: string }> {
  const id = (n.tag ?? '').replace(/^gf-/, '')
  const today = todayISO()
  const [entries, targets, cfg, dayRow] = await Promise.all([
    db.entries.where('date').equals(today).toArray(),
    getSetting('targets'),
    getSetting('pushConfig'),
    db.days.get(today),
  ])
  const t = targets[dayTypeFor(today, dayRow?.dayType, cfg.gym)]
  const eaten = sumEntries(entries)
  const pLeft = r(t.p - eaten.p)
  const kcalLeft = kcalLeftText(t.kcal - eaten.kcal)
  const logged = (m: MealType) => entries.some((e: Entry) => e.meal === m)
  const meals = new Set(entries.map((e) => e.meal))
  const out = (body: string, title = n.title) => ({ title, body })

  const meal = MEAL_OF[id]
  if (meal && logged(meal)) return out(`${MEAL_LABELS[meal]} logged ✓ ${kcalLeft} today.`)

  switch (id) {
    case 'morning':
      return out(`${n.body} Today: ${t.kcal} kcal · ${t.p} g protein.`)
    case 'breakfast':
    case 'lunch':
    case 'dinner':
      return out(`${n.body} ${kcalLeft}, ${Math.max(pLeft, 0)} g protein to go.`)
    case 'preGym':
      return out(`${n.body} ${Math.max(r(t.c - eaten.c), 0)} g carbs left today.`)
    case 'postGym':
      return out(
        pLeft > 0
          ? `You're at ${r(eaten.p)} / ${t.p} g protein: ${pLeft} g to go. Get some in within the hour.`
          : `Protein target hit ✓ (${r(eaten.p)} g). Still have a proper meal.`,
      )
    case 'logCheck':
      if (meals.size === 0) return out('Nothing logged yet today. Add what you’ve eaten so far.')
      if (meals.size === 1 && meals.has('breakfast')) return out('Only breakfast logged so far. Anything since?')
      return out(`${meals.size} meal${meals.size === 1 ? '' : 's'} logged · ${kcalLeft}.`)
    case 'protein':
      return pLeft > 0
        ? out(`${r(eaten.p)} / ${t.p} g protein. ${pLeft} g to go: a can of tuna is ~25 g, 250 g skyr ~25 g.`)
        : out(`Protein target hit ✓ ${r(eaten.p)} g today.`)
    case 'dayCheck':
      return out(
        `${r(eaten.kcal)} / ${t.kcal} kcal · protein ${r(eaten.p)} / ${t.p} g` +
          (pLeft > 0 ? `. ${pLeft} g protein to go.` : ' ✓'),
      )
    case 'backup':
      return out(await backupText())
    case 'test':
      return out(`Reminders work, and your phone filled this in: ${kcalLeft} today.`)
    default:
      return out(n.body)
  }
}

/** "Last backup 6 days ago. This week: protein hit 5/7 days, avg 2,450 kcal." */
async function backupText(): Promise<string> {
  const today = todayISO()
  const start = addDays(today, -7)
  const [lastBackupAt, targets, cfg, entries, dayRows] = await Promise.all([
    getSetting('lastBackupAt'),
    getSetting('targets'),
    getSetting('pushConfig'),
    db.entries.where('date').between(start, today, true, false).toArray(),
    db.days.where('date').between(start, today, true, false).toArray(),
  ])
  const ago = daysSince(lastBackupAt)
  const backup = ago === null ? 'No backup yet.' : ago === 0 ? 'Last backup: today.' : `Last backup ${ago} day${ago === 1 ? '' : 's'} ago.`
  let hit = 0
  let loggedDays = 0
  let kcal = 0
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today, -i)
    const es = entries.filter((e) => e.date === d)
    if (!es.length) continue
    const tot = sumEntries(es)
    const type = dayTypeFor(d, dayRows.find((x) => x.date === d)?.dayType, cfg.gym)
    loggedDays++
    kcal += tot.kcal
    if (tot.p >= targets[type].p) hit++
  }
  const week = loggedDays
    ? ` This week: protein hit ${hit}/7 days, avg ${r(kcal / loggedDays)} kcal.`
    : ''
  return backup + week
}
