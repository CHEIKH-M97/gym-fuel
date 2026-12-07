// Gym Fuel reminder Worker.
// Stores ONE KV record: push subscriptions, the reminder schedule and (optional, Layer 3) today's
// meal checkmarks. It never receives foods, amounts, targets or anything else from the meal log.
import {
  dueAt,
  messageFor,
  normalizeConfig,
  normalizeStatus,
  pushPayload,
  localParts,
  type DayStatus,
  type PushConfig,
  type PushMessage,
} from '../../src/push/schedule.ts'
import { b64urlEncode, publicKeyFromJwk, sendPush, type PushSubscriptionJSON, type VapidKeys } from './webpush.ts'

type AppEnv = Env & {
  SHARED_SECRET: string
  VAPID_PRIVATE_JWK: string
}

interface Device {
  subscription: PushSubscriptionJSON
  addedAt: number
  lastStatus?: number
}

interface State {
  devices: Device[]
  config: PushConfig | null
  status: DayStatus | null
}

const KEY = 'state'
const MAX_DEVICES = 5
const MAX_BODY = 16_384

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } })

async function load(env: AppEnv): Promise<State> {
  const s = await env.STATE.get<State>(KEY, 'json')
  return { devices: s?.devices ?? [], config: s?.config ? normalizeConfig(s.config) : null, status: normalizeStatus(s?.status) }
}

const save = (env: AppEnv, state: State) => env.STATE.put(KEY, JSON.stringify(state))

function vapidKeys(env: AppEnv): VapidKeys {
  if (!env.VAPID_PRIVATE_JWK) throw new Error('VAPID_PRIVATE_JWK secret is not set')
  return { privateJwk: JSON.parse(env.VAPID_PRIVATE_JWK) as JsonWebKey, subject: env.VAPID_SUBJECT }
}

/** Constant-time check of the Bearer token against SHARED_SECRET. */
async function authorized(req: Request, env: AppEnv): Promise<boolean> {
  if (!env.SHARED_SECRET) return false
  const given = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [a, b] = await Promise.all([digest(given), digest(env.SHARED_SECRET)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

function validSubscription(v: unknown): v is PushSubscriptionJSON {
  const s = v as PushSubscriptionJSON
  return (
    typeof s?.endpoint === 'string' &&
    // Real push services are HTTPS; plain http is accepted only for localhost (local testing).
    /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(s.endpoint) &&
    s.endpoint.length < 1024 &&
    typeof s.keys?.p256dh === 'string' &&
    typeof s.keys?.auth === 'string'
  )
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new Error('Body too large')
  const data = JSON.parse(text || '{}') as unknown
  if (typeof data !== 'object' || data === null) throw new Error('Expected a JSON object')
  return data as Record<string, unknown>
}

/** Send one message to every device (or one). Dead subscriptions are dropped. Returns per-device status codes. */
async function deliver(env: AppEnv, state: State, messages: PushMessage[], onlyEndpoint?: string): Promise<number[]> {
  const vapid = vapidKeys(env)
  const appUrl = state.config?.appUrl || env.VAPID_SUBJECT
  const codes: number[] = []
  const gone = new Set<string>()
  let changed = false
  for (const device of state.devices) {
    if (onlyEndpoint && device.subscription.endpoint !== onlyEndpoint) continue
    for (const msg of messages) {
      try {
        const r = await sendPush(device.subscription, pushPayload(msg, appUrl), vapid)
        codes.push(r.status)
        if (r.gone) gone.add(device.subscription.endpoint)
        if (device.lastStatus !== r.status) {
          device.lastStatus = r.status
          changed = true
        }
        console.log(`push ${msg.id} → ${new URL(device.subscription.endpoint).host}: ${r.status}`)
      } catch (e) {
        codes.push(0)
        console.error(`push ${msg.id} failed: ${(e as Error).message}`)
      }
    }
  }
  if (gone.size) {
    state.devices = state.devices.filter((d) => !gone.has(d.subscription.endpoint))
    changed = true
  }
  if (changed) await save(env, state)
  return codes
}

async function handle(req: Request, env: AppEnv): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (!(await authorized(req, env))) return json({ error: 'unauthorized' }, 401)

  const { pathname } = new URL(req.url)
  const route = `${req.method} ${pathname}`

  if (route === 'GET /health') {
    const state = await load(env)
    let vapidPublicKey: string | null = null
    try {
      vapidPublicKey = b64urlEncode(publicKeyFromJwk(vapidKeys(env).privateJwk))
    } catch {
      // reported below
    }
    return json({
      ok: vapidPublicKey !== null,
      error: vapidPublicKey ? undefined : 'VAPID_PRIVATE_JWK secret is missing or invalid',
      vapidPublicKey,
      devices: state.devices.length,
      configured: state.config !== null,
      statusDate: state.status?.date ?? null,
    })
  }

  const body = await readBody(req)
  const state = await load(env)

  switch (route) {
    case 'POST /subscribe': {
      if (!validSubscription(body.subscription)) return json({ error: 'invalid subscription' }, 400)
      const sub = body.subscription
      state.devices = [
        ...state.devices.filter((d) => d.subscription.endpoint !== sub.endpoint),
        { subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, addedAt: Date.now() },
      ].slice(-MAX_DEVICES)
      await save(env, state)
      return json({ ok: true, devices: state.devices.length })
    }
    case 'POST /unsubscribe': {
      state.devices = state.devices.filter((d) => d.subscription.endpoint !== body.endpoint)
      await save(env, state)
      return json({ ok: true, devices: state.devices.length })
    }
    case 'PUT /config': {
      state.config = normalizeConfig(body.config)
      await save(env, state)
      return json({ ok: true })
    }
    case 'PUT /status': {
      const status = normalizeStatus(body.status)
      if (!status) return json({ error: 'invalid status' }, 400)
      state.status = status
      await save(env, state)
      return json({ ok: true })
    }
    case 'POST /test': {
      if (!state.devices.length) return json({ error: 'no devices subscribed' }, 400)
      const cfg = state.config ?? normalizeConfig({})
      const today = localParts(new Date(), cfg.timeZone).date
      const codes = await deliver(env, state, [messageFor(cfg, 'test', today)], typeof body.endpoint === 'string' ? body.endpoint : undefined)
      return json({ ok: codes.length > 0 && codes.every((c) => c >= 200 && c < 300), codes })
    }
  }
  return json({ error: 'not found' }, 404)
}

export default {
  async fetch(req, env) {
    try {
      return await handle(req, env as AppEnv)
    } catch (e) {
      console.error(e)
      return json({ error: (e as Error).message }, 500)
    }
  },

  async scheduled(controller, env, ctx) {
    const appEnv = env as AppEnv
    const state = await load(appEnv)
    if (!state.config || !state.devices.length) return
    // scheduledTime is the minute the cron was meant for, so a late start still matches the right reminders.
    const { due, skipped } = dueAt(state.config, state.status, new Date(controller.scheduledTime))
    for (const s of skipped) console.log(`skip ${s}`)
    if (due.length) ctx.waitUntil(deliver(appEnv, state, due).then(() => undefined))
  },
} satisfies ExportedHandler<Env>
