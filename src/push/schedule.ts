// Reminder schedule logic shared by the app (preview, settings) and the Cloudflare Worker (sending).
// Pure TypeScript: no DOM, no Dexie, no Worker APIs. It must stay that way so both sides can import it.
import { MEALS, type MealType } from '../db/types.ts'

export const REMINDER_IDS = [
  'morning',
  'breakfast',
  'lunch',
  'preGym',
  'leave',
  'postGym',
  'logCheck',
  'dinner',
  'protein',
  'dayCheck',
  'backup',
] as const
export type ReminderId = (typeof REMINDER_IDS)[number] | 'test'

export interface TimedSlot {
  enabled: boolean
  /** "HH:mm" in the configured time zone. */
  time: string
}

export interface GymConfig {
  enabled: boolean
  /** 0 = Sunday … 6 = Saturday. */
  days: number[]
  /** Session start, "HH:mm". */
  time: string
  sessionMin: number
  /** Rotation order, e.g. Push, Pull, Legs. */
  splits: string[]
  /** The first gym day on or after anchorDate does splits[anchorIndex]. */
  anchorDate: string
  anchorIndex: number
  /** Pre-gym meal reminder, minutes before the session. */
  preMin: number
  /** "Time to go" reminder, minutes before the session. */
  leaveMin: number
}

export interface PushConfig {
  version: 1
  timeZone: string
  /** Absolute app URL notifications open, set by the app when syncing. */
  appUrl: string
  gym: GymConfig
  reminders: {
    morning: TimedSlot
    breakfast: TimedSlot
    lunch: TimedSlot
    dinner: TimedSlot
    logCheck: TimedSlot
    protein: TimedSlot
    dayCheck: TimedSlot
    backup: TimedSlot & { weekday: number }
    preGym: { enabled: boolean }
    leave: { enabled: boolean }
    postGym: { enabled: boolean }
  }
  /** Layer 3: the app shares today's meal checkmarks so the Worker can skip reminders that aren't needed. */
  smartSkip: boolean
  quiet: { enabled: boolean; start: string; end: string }
  /** "" or YYYY-MM-DD: no reminders up to and including this date. */
  pausedUntil: string
}

/** What the app shares in Layer 3: no foods, no amounts. */
export interface DayStatus {
  date: string
  meals: MealType[]
  proteinHit: boolean
}

export const DEFAULT_PUSH_CONFIG: PushConfig = {
  version: 1,
  timeZone: 'Africa/Tunis',
  appUrl: '',
  gym: {
    enabled: false,
    days: [1, 2, 3, 4, 5, 6],
    time: '18:00',
    sessionMin: 75,
    splits: ['Push', 'Pull', 'Legs'],
    anchorDate: '2026-12-07',
    anchorIndex: 0,
    preMin: 90,
    leaveMin: 20,
  },
  reminders: {
    morning: { enabled: true, time: '08:00' },
    breakfast: { enabled: false, time: '09:30' },
    lunch: { enabled: true, time: '13:00' },
    dinner: { enabled: true, time: '20:30' },
    logCheck: { enabled: true, time: '16:00' },
    protein: { enabled: true, time: '21:00' },
    dayCheck: { enabled: true, time: '22:30' },
    backup: { enabled: true, time: '20:00', weekday: 0 },
    preGym: { enabled: true },
    leave: { enabled: true },
    postGym: { enabled: true },
  },
  smartSkip: true,
  quiet: { enabled: true, start: '23:30', end: '07:30' },
  pausedUntil: '',
}

// ---- Validation (config comes from storage or over the network) ----

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const time = (v: unknown, d: string) => (typeof v === 'string' && TIME.test(v) ? v : d)
const int = (v: unknown, d: number, min: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : d

function slot(v: unknown, d: TimedSlot): TimedSlot {
  const o = isObj(v) ? v : {}
  return { enabled: bool(o.enabled, d.enabled), time: time(o.time, d.time) }
}

/** Fill gaps with defaults and drop anything malformed. Safe on any input. */
export function normalizeConfig(raw: unknown): PushConfig {
  const d = DEFAULT_PUSH_CONFIG
  const o = isObj(raw) ? raw : {}
  const g = isObj(o.gym) ? o.gym : {}
  const r = isObj(o.reminders) ? o.reminders : {}
  const q = isObj(o.quiet) ? o.quiet : {}
  const splits = Array.isArray(g.splits)
    ? g.splits.filter((s): s is string => typeof s === 'string' && s.trim() !== '').map((s) => s.trim().slice(0, 24)).slice(0, 7)
    : []
  const days = Array.isArray(g.days) ? [...new Set(g.days.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6))].sort() : d.gym.days
  const gymSplits = splits.length ? splits : d.gym.splits
  const backup = isObj(r.backup) ? r.backup : {}
  const flag = (v: unknown, def: boolean) => ({ enabled: bool(isObj(v) ? v.enabled : undefined, def) })
  return {
    version: 1,
    timeZone: typeof o.timeZone === 'string' && o.timeZone ? o.timeZone : d.timeZone,
    appUrl: typeof o.appUrl === 'string' && /^https?:\/\//.test(o.appUrl) ? o.appUrl : '',
    gym: {
      enabled: bool(g.enabled, d.gym.enabled),
      days,
      time: time(g.time, d.gym.time),
      sessionMin: int(g.sessionMin, d.gym.sessionMin, 15, 300),
      splits: gymSplits,
      anchorDate: typeof g.anchorDate === 'string' && DATE.test(g.anchorDate) ? g.anchorDate : d.gym.anchorDate,
      anchorIndex: int(g.anchorIndex, 0, 0, gymSplits.length - 1),
      preMin: int(g.preMin, d.gym.preMin, 10, 300),
      leaveMin: int(g.leaveMin, d.gym.leaveMin, 5, 180),
    },
    reminders: {
      morning: slot(r.morning, d.reminders.morning),
      breakfast: slot(r.breakfast, d.reminders.breakfast),
      lunch: slot(r.lunch, d.reminders.lunch),
      dinner: slot(r.dinner, d.reminders.dinner),
      logCheck: slot(r.logCheck, d.reminders.logCheck),
      protein: slot(r.protein, d.reminders.protein),
      dayCheck: slot(r.dayCheck, d.reminders.dayCheck),
      backup: { ...slot(backup, d.reminders.backup), weekday: int(backup.weekday, d.reminders.backup.weekday, 0, 6) },
      preGym: flag(r.preGym, d.reminders.preGym.enabled),
      leave: flag(r.leave, d.reminders.leave.enabled),
      postGym: flag(r.postGym, d.reminders.postGym.enabled),
    },
    smartSkip: bool(o.smartSkip, d.smartSkip),
    quiet: { enabled: bool(q.enabled, d.quiet.enabled), start: time(q.start, d.quiet.start), end: time(q.end, d.quiet.end) },
    pausedUntil: typeof o.pausedUntil === 'string' && DATE.test(o.pausedUntil) ? o.pausedUntil : '',
  }
}

export function normalizeStatus(raw: unknown): DayStatus | null {
  if (!isObj(raw) || typeof raw.date !== 'string' || !DATE.test(raw.date)) return null
  const meals = Array.isArray(raw.meals) ? MEALS.filter((m) => (raw.meals as unknown[]).includes(m)) : []
  return { date: raw.date, meals, proteinHit: raw.proteinHit === true }
}

// ---- Dates and times ----

export const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
export const fromMinutes = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** 0 = Sunday … 6 = Saturday, for a YYYY-MM-DD date. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Local date, "HH:mm" and weekday of an instant in a time zone. */
export function localParts(instant: Date, timeZone: string): { date: string; time: string; weekday: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  )
  const date = `${parts.year}-${parts.month}-${parts.day}`
  return { date, time: `${parts.hour}:${parts.minute}`, weekday: weekdayOf(date) }
}

// ---- Gym rotation ----

export const isGymDay = (gym: GymConfig, date: string) => gym.enabled && gym.days.includes(weekdayOf(date))

/** Which split a gym day does, counting gym days from the anchor. null on non-gym days. */
export function splitFor(gym: GymConfig, date: string): string | null {
  if (!isGymDay(gym, date) || !gym.splits.length) return null
  let count = 0
  if (date >= gym.anchorDate) {
    for (let d = gym.anchorDate; d < date && count < 5000; d = shiftDate(d, 1)) if (isGymDay(gym, d)) count++
  } else {
    for (let d = date; d < gym.anchorDate && count > -5000; d = shiftDate(d, 1)) if (isGymDay(gym, d)) count--
  }
  const n = gym.splits.length
  return gym.splits[(((gym.anchorIndex + count) % n) + n) % n]
}

/** The next gym day on or after `date` (within 2 weeks), or null. */
export function nextGymDay(gym: GymConfig, date: string): string | null {
  for (let i = 0; i < 14; i++) {
    const d = shiftDate(date, i)
    if (isGymDay(gym, d)) return d
  }
  return null
}

// ---- What fires when ----

export interface PlannedReminder {
  id: Exclude<ReminderId, 'test'>
  time: string
}

/** Every reminder scheduled for a date, in time order (before pause, quiet hours and skips). */
export function planForDate(cfg: PushConfig, date: string): PlannedReminder[] {
  const r = cfg.reminders
  const weekday = weekdayOf(date)
  const out: PlannedReminder[] = []
  const add = (id: PlannedReminder['id'], enabled: boolean, t: string | null) => {
    if (enabled && t) out.push({ id, time: t })
  }
  const gymDay = isGymDay(cfg.gym, date)
  const gymMin = toMinutes(cfg.gym.time)
  const at = (m: number) => (m >= 0 && m < 24 * 60 ? fromMinutes(m) : null)

  add('morning', r.morning.enabled, r.morning.time)
  add('breakfast', r.breakfast.enabled, r.breakfast.time)
  add('lunch', r.lunch.enabled, r.lunch.time)
  add('dinner', r.dinner.enabled, r.dinner.time)
  add('logCheck', r.logCheck.enabled, r.logCheck.time)
  add('protein', r.protein.enabled, r.protein.time)
  add('dayCheck', r.dayCheck.enabled, r.dayCheck.time)
  add('backup', r.backup.enabled && weekday === r.backup.weekday, r.backup.time)
  if (gymDay) {
    add('preGym', r.preGym.enabled, at(gymMin - cfg.gym.preMin))
    add('leave', r.leave.enabled, at(gymMin - cfg.gym.leaveMin))
    add('postGym', r.postGym.enabled, at(gymMin + cfg.gym.sessionMin))
  }
  return out.sort((a, b) => toMinutes(a.time) - toMinutes(b.time))
}

export function inQuietHours(cfg: PushConfig, hhmm: string): boolean {
  if (!cfg.quiet.enabled) return false
  const t = toMinutes(hhmm)
  const s = toMinutes(cfg.quiet.start)
  const e = toMinutes(cfg.quiet.end)
  return s <= e ? t >= s && t < e : t >= s || t < e
}

export const isPaused = (cfg: PushConfig, date: string) => cfg.pausedUntil !== '' && date <= cfg.pausedUntil

/**
 * Layer 3: should a reminder be skipped because today's checkmarks show it isn't needed?
 * Without fresh checkmarks for today, nothing is skipped.
 */
export function skipReason(cfg: PushConfig, id: ReminderId, status: DayStatus | null, date: string): string | null {
  if (!cfg.smartSkip || !status || status.date !== date) return null
  const logged = (m: MealType) => status.meals.includes(m)
  switch (id) {
    case 'breakfast':
    case 'lunch':
    case 'dinner':
      return logged(id) ? `${id} already logged` : null
    case 'preGym':
      return logged('pregym') ? 'pre-gym meal already logged' : null
    case 'postGym':
      return logged('postgym') ? 'post-gym meal already logged' : null
    case 'logCheck':
      return status.meals.some((m) => m !== 'breakfast') ? 'meals logged since breakfast' : null
    case 'protein':
      return status.proteinHit ? 'protein target hit' : null
    default:
      return null
  }
}

// ---- Notification content (generic; the phone rewrites the body with local numbers) ----

export interface PushMessage {
  id: ReminderId
  title: string
  body: string
  /** Hash route opened on tap, e.g. "/log?meal=lunch". */
  route: string
}

function pick(list: string[], seed: string): string {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0
  return list[Math.abs(h) % list.length]
}

export function messageFor(cfg: PushConfig, id: ReminderId, date: string): PushMessage {
  const split = splitFor(cfg.gym, date)
  const gymAt = cfg.gym.time
  const v = (list: string[]) => pick(list, `${date}:${id}`)
  switch (id) {
    case 'morning':
      return split
        ? { id, title: `${split} day 🏋️`, body: v([`Gym at ${gymAt}. Fuel up for it.`, `Gym at ${gymAt}. Carbs are your friend today.`, `Session at ${gymAt}. Start with a protein breakfast.`]), route: '/?r=morning' }
        : { id, title: 'Rest day 😌', body: v(['Recovery is part of the plan. Keep protein high.', 'Lower carbs today, same protein.', 'No gym today. Eat well and sleep well.']), route: '/?r=morning' }
    case 'breakfast':
      return { id, title: 'Breakfast 🍳', body: v(['Start with protein. Log your breakfast.', 'Eggs, lben, oats? Log what you had.']), route: '/log?meal=breakfast&r=breakfast' }
    case 'lunch':
      return { id, title: 'Lunch 🍽️', body: v(['Time to log lunch.', 'Lunch time. Snap it or log it.', 'What’s for lunch? Log it in 10 seconds.']), route: '/log?meal=lunch&r=lunch' }
    case 'dinner':
      return { id, title: 'Dinner 🌙', body: v(['Time to log dinner.', 'Dinner time. Log it while you remember.']), route: '/log?meal=dinner&r=dinner' }
    case 'preGym':
      return { id, title: 'Pre-gym fuel ⚡', body: `${split ?? 'Gym'} at ${gymAt}. Quick carbs now: dates, banana, bread.`, route: '/log?meal=pregym&r=preGym' }
    case 'leave':
      return { id, title: `${split ?? 'Gym'} day. Time to go 💪`, body: v([`Session at ${gymAt}. Leave in ${cfg.gym.leaveMin} min.`, `${cfg.gym.leaveMin} min to go. Water bottle, towel, headphones.`]), route: '/?r=leave' }
    case 'postGym':
      return { id, title: 'Post-gym 🍗', body: v(['Get ~40 g protein in the next hour.', 'Good work. Protein + carbs now.']), route: '/log?meal=postgym&r=postGym' }
    case 'logCheck':
      return { id, title: 'Log check 📝', body: 'Anything since breakfast? Log it while you remember.', route: '/log?r=logCheck' }
    case 'protein':
      return { id, title: 'Protein check 🔥', body: 'You haven’t hit your protein target yet.', route: '/?r=protein' }
    case 'dayCheck':
      return { id, title: 'Day check 🌙', body: 'How did today go? Tap for your totals.', route: '/?r=dayCheck' }
    case 'backup':
      return { id, title: 'Weekly backup 💾', body: 'Save a backup to Files. It takes 5 seconds.', route: '/settings?section=backup&r=backup' }
    case 'test':
      return { id, title: 'Gym Fuel ✓', body: 'Test notification. Reminders are working.', route: '/?r=test' }
  }
}

/** Reminders to send at this instant (the cron's scheduled minute). */
export function dueAt(cfg: PushConfig, status: DayStatus | null, instant: Date): { due: PushMessage[]; skipped: string[] } {
  const { date, time: now } = localParts(instant, cfg.timeZone)
  const skipped: string[] = []
  if (isPaused(cfg, date)) return { due: [], skipped }
  const due: PushMessage[] = []
  for (const p of planForDate(cfg, date)) {
    if (p.time !== now) continue
    if (inQuietHours(cfg, now)) {
      skipped.push(`${p.id}: quiet hours`)
      continue
    }
    const reason = skipReason(cfg, p.id, status, date)
    if (reason) skipped.push(`${p.id}: ${reason}`)
    else due.push(messageFor(cfg, p.id, date))
  }
  return { due, skipped }
}

export const REMINDER_LABELS: Record<Exclude<ReminderId, 'test'>, string> = {
  morning: 'Morning brief',
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  preGym: 'Pre-gym fuel',
  leave: 'Time to go',
  postGym: 'Post-gym',
  logCheck: 'Log check',
  dinner: 'Dinner',
  protein: 'Protein check',
  dayCheck: 'Day check',
  backup: 'Weekly backup',
}

/**
 * Classic Web Push payload, handled by the app's service worker (sw.ts), which rewrites the text with
 * local numbers and always shows a notification.
 * Declarative Web Push (`web_push: 8030`) was tried first: on iOS the platform displayed it directly and
 * never woke the service worker, even with `mutable: true`, so the numbers could not be filled in.
 */
export function pushPayload(msg: PushMessage, appUrl: string) {
  return {
    title: msg.title,
    body: msg.body,
    tag: `gf-${msg.id}`,
    url: `${appUrl}#${msg.route}`,
  }
}
