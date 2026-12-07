import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BellOff, BellRing, Eye, EyeOff } from 'lucide-react'
import { getSetting, setSetting } from '../../db/settings'
import { checkWorker, currentSubscription, disablePush, enablePush, pushSupported, sendTestPush, syncConfig, WorkerError } from '../../push/client'
import { Card } from '../../components/Page'

type Status = { kind: 'ok' | 'error' | 'busy'; text: string } | null

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))

export default function ConnectionCard() {
  const stored = useLiveQuery(async () => ({
    url: await getSetting('workerUrl'),
    secret: await getSetting('workerSecret'),
    vapid: await getSetting('vapidPublicKey'),
  }))
  return stored ? <Connection {...stored} /> : null
}

/** What the service worker did with the last push (written by sw.ts). */
function LastPush() {
  const last = useLiveQuery(() => getSetting('lastPush'))
  if (last === undefined) return null
  if (last === null) return <p className="mt-2 text-xs text-neutral-500">No reminder has reached the app’s code yet.</p>
  const time = new Date(last.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
  const what =
    last.result === 'personalized'
      ? `personalized ✓ (${last.ms} ms)`
      : last.result === 'timeout'
        ? 'shown as sent: filling in the numbers took too long'
        : `shown as sent: ${last.detail || 'error'}`
  return (
    <p className={`mt-2 text-xs ${last.result === 'personalized' ? 'text-neutral-500' : 'text-amber-300'}`}>
      Last reminder handled by the app: {time} · {last.tag.replace(/^gf-/, '') || 'untagged'} · {what}
      {last.source === 'none' ? ' · no message data' : last.source === 'proposed' ? ' · via iOS proposal' : ''}
    </p>
  )
}

function Connection({ url: savedUrl, secret: savedSecret, vapid }: { url: string; secret: string; vapid: string }) {
  const [url, setUrl] = useState(savedUrl)
  const [secret, setSecret] = useState(savedSecret)
  const [show, setShow] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  const dirty = url.trim() !== savedUrl || secret.trim() !== savedSecret
  const connected = savedUrl !== '' && savedSecret !== '' && vapid !== ''

  const refresh = () => currentSubscription().then((s) => setSubscribed(s !== null), () => setSubscribed(false))
  useEffect(() => {
    void refresh()
  }, [])

  const run = async (busy: string, fn: () => Promise<string>) => {
    setStatus({ kind: 'busy', text: busy })
    try {
      setStatus({ kind: 'ok', text: await fn() })
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof WorkerError ? e.message : (e as Error).message || String(e) })
    }
    await refresh()
  }

  const saveAndCheck = () =>
    run('Checking…', async () => {
      await setSetting('workerUrl', url.trim())
      await setSetting('workerSecret', secret.trim())
      const h = await checkWorker()
      if (!h.ok) throw new WorkerError(h.error ?? 'The Worker isn’t set up yet.')
      return `Connected ✓ · ${h.devices} phone${h.devices === 1 ? '' : 's'} subscribed`
    })

  // No await before enablePush: iOS only shows the permission prompt straight from a tap.
  const enable = () =>
    run('Asking for permission…', async () => {
      await enablePush(vapid)
      return 'Notifications on ✓ Tap “Send test” to check.'
    })

  const unsupported = !pushSupported()
  const field = 'h-11 w-full min-w-0 rounded-lg bg-neutral-800 px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-lime-400'

  return (
    <Card>
      <h2 id="connection" className="mb-1 font-semibold">
        Your reminder Worker
      </h2>
      <p className="mb-4 text-sm text-neutral-400">
        A small Cloudflare Worker you deploy sends the pushes (setup steps are in the README). It stores your schedule and push
        address, plus today’s checkmarks if you turn that on. Never your meals.
      </p>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">Worker URL</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://gym-fuel-push.<you>.workers.dev"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">Shared secret</span>
          <div className="flex gap-2">
            <input
              type={show ? 'text' : 'password'}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className={field}
            />
            <button
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide secret' : 'Show secret'}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-neutral-800 text-neutral-300"
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>
        <button
          onClick={saveAndCheck}
          disabled={status?.kind === 'busy' || !url.trim() || !secret.trim()}
          className="h-11 w-full rounded-xl bg-neutral-100 font-semibold text-neutral-950 disabled:opacity-40"
        >
          {dirty ? 'Save and check' : 'Check connection'}
        </button>

        <div className="border-t border-white/5 pt-3">
          {unsupported ? (
            <p className="text-sm text-amber-300">
              {isIOS() && !isStandalone()
                ? 'Notifications only work in the installed app: open Gym Fuel from your Home Screen.'
                : 'This browser doesn’t support push notifications.'}
            </p>
          ) : subscribed ? (
            <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto flex items-center gap-1.5 text-sm font-medium text-lime-400">
                <BellRing size={16} aria-hidden /> Notifications on
              </span>
              <button
                onClick={() =>
                  run('Sending…', async () => {
                    await syncConfig(true)
                    await sendTestPush()
                    return 'Sent. It should arrive in a few seconds.'
                  })
                }
                disabled={status?.kind === 'busy' || !connected}
                className="h-10 rounded-xl bg-lime-400 px-4 text-sm font-semibold text-neutral-950 disabled:opacity-40"
              >
                Send test
              </button>
              <button
                onClick={() => run('Turning off…', async () => (await disablePush(), 'Notifications off on this phone.'))}
                disabled={status?.kind === 'busy'}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-neutral-800 px-3 text-sm font-semibold text-neutral-300"
              >
                <BellOff size={16} aria-hidden /> Turn off
              </button>
            </div>
            <LastPush />
            </>
          ) : (
            <>
              <button
                onClick={enable}
                disabled={!connected || status?.kind === 'busy'}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300 disabled:opacity-40"
              >
                <BellRing size={18} aria-hidden /> Enable notifications
              </button>
              {!connected && <p className="mt-2 text-xs text-neutral-500">Save and check the Worker first.</p>}
            </>
          )}
        </div>

        {status && (
          <p
            role="status"
            className={`text-sm ${status.kind === 'error' ? 'text-rose-400' : status.kind === 'ok' ? 'text-lime-400' : 'text-neutral-400'}`}
          >
            {status.text}
          </p>
        )}
      </div>
    </Card>
  )
}
