// Talks to the user's own Cloudflare Worker. Sends only: the push subscription, the reminder schedule
// and (Layer 3, optional) today's meal checkmarks.
import { db } from '../db/schema'
import { getSetting, setSetting } from '../db/settingsStore'
import { getDayType } from '../db/dayType'
import { MEALS } from '../db/types'
import { todayISO } from '../lib/dates'
import { sumEntries } from '../lib/macros'
import type { DayStatus, PushConfig } from './schedule.ts'

export class WorkerError extends Error {}

export interface WorkerHealth {
  ok: boolean
  error?: string
  vapidPublicKey: string | null
  devices: number
  configured: boolean
  statusDate: string | null
}

async function connection(): Promise<{ url: string; secret: string }> {
  const [url, secret] = await Promise.all([getSetting('workerUrl'), getSetting('workerSecret')])
  if (!url.trim() || !secret.trim()) throw new WorkerError('Add your Worker URL and secret first.')
  return { url: url.trim().replace(/\/+$/, ''), secret: secret.trim() }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { url, secret } = await connection()
  let res: Response
  try {
    res = await fetch(url + path, {
      method,
      headers: { Authorization: `Bearer ${secret}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new WorkerError(navigator.onLine ? 'Can’t reach the Worker. Check the URL.' : 'You’re offline.')
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (res.status === 401) throw new WorkerError('The Worker rejected the secret. It must match SHARED_SECRET.')
  if (!res.ok) throw new WorkerError(data.error ? `Worker: ${data.error}` : `Worker error ${res.status}`)
  return data
}

/** Check the connection and cache the VAPID key, so "Enable" can ask for permission immediately. */
export async function checkWorker(): Promise<WorkerHealth> {
  const health = await call<WorkerHealth>('GET', '/health')
  if (health.vapidPublicKey) await setSetting('vapidPublicKey', health.vapidPublicKey)
  return health
}

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

/**
 * Must be called straight from a tap: iOS only shows the permission prompt for a user gesture,
 * so nothing is awaited before requestPermission().
 */
export async function enablePush(vapidPublicKey: string): Promise<void> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted')
    throw new WorkerError(
      permission === 'denied'
        ? 'Notifications are blocked. Turn them on in iPhone Settings → Notifications → Gym Fuel.'
        : 'Notifications weren’t allowed.',
    )
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  // A subscription made with another Worker's key can't be reused.
  const key = keyBytes(vapidPublicKey)
  const current = sub?.options.applicationServerKey
  if (sub && current && !sameBytes(new Uint8Array(current), key)) {
    await sub.unsubscribe()
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await call('POST', '/subscribe', { subscription: sub.toJSON() })
  await syncConfig(true)
  await syncStatus(true)
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i])

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription()
  if (!sub) return
  await call('POST', '/unsubscribe', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe()
}

export async function sendTestPush(): Promise<void> {
  const sub = await currentSubscription()
  if (!sub) throw new WorkerError('Notifications aren’t enabled on this phone yet.')
  const r = await call<{ ok: boolean; codes: number[] }>('POST', '/test', { endpoint: sub.endpoint })
  if (!r.ok) throw new WorkerError(`The push service answered ${r.codes.join(', ') || 'nothing'}. Try Enable again.`)
}

const appUrl = () => location.origin + location.pathname

/** Push the reminder schedule to the Worker (skipped when unchanged unless forced). */
export async function syncConfig(force = false): Promise<void> {
  const config: PushConfig = { ...(await getSetting('pushConfig')), appUrl: appUrl() }
  const json = JSON.stringify(config)
  if (!force && json === (await getSetting('pushConfigSynced'))) return
  await call('PUT', '/config', { config })
  await setSetting('pushConfigSynced', json)
}

/** Layer 3: today's checkmarks (which meals have entries, protein target hit). No foods, no amounts. */
export async function buildStatus(date = todayISO()): Promise<DayStatus> {
  const [entries, targets, dayType] = await Promise.all([
    db.entries.where('date').equals(date).toArray(),
    getSetting('targets'),
    getDayType(date),
  ])
  return {
    date,
    meals: MEALS.filter((m) => entries.some((e) => e.meal === m)),
    proteinHit: sumEntries(entries).p >= targets[dayType].p,
  }
}

export async function syncStatus(force = false): Promise<void> {
  const cfg = await getSetting('pushConfig')
  if (!cfg.smartSkip) return
  const json = JSON.stringify(await buildStatus())
  if (!force && json === (await getSetting('pushStatusSynced'))) return
  await call('PUT', '/status', { status: JSON.parse(json) })
  await setSetting('pushStatusSynced', json)
}

/** True when this phone is subscribed and a Worker is configured. */
export async function pushActive(): Promise<boolean> {
  const [url, secret] = await Promise.all([getSetting('workerUrl'), getSetting('workerSecret')])
  if (!url || !secret || typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  return (await currentSubscription()) !== null
}
