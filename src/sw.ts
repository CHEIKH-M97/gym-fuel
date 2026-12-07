/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { composeNotification, recordPush, type PushDiagnostics } from './push/compose'

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>
}

// App shell: every built file is precached, so the app opens and logs offline.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

// The "Update" button in the app asks the waiting worker to take over.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

// ---- Web Push reminders ----
// The Worker sends { title, body, tag, url } (older builds sent Declarative Web Push: { web_push, notification }).
// Here the generic text is replaced with numbers from the local database. If that fails or is slow,
// the original text is shown. iOS requires a notification for every push, so one is always shown.
interface DeclarativeNotification {
  title?: string
  body?: string
  tag?: string
  navigate?: string
}

type ProposedNotification = { title?: string; body?: string; tag?: string; navigate?: string; data?: { url?: string } }

/** Reads the message from the push data, or from the notification iOS proposes for a declarative message. */
function readPayload(event: PushEvent): { n: DeclarativeNotification; source: PushDiagnostics['source'] } {
  try {
    const data = event.data?.json() as
      | { notification?: DeclarativeNotification; title?: string; body?: string; tag?: string; url?: string }
      | undefined
    if (data?.notification) return { n: data.notification, source: 'data' }
    if (data) return { n: { title: data.title, body: data.body, tag: data.tag, navigate: data.url }, source: 'data' }
  } catch {
    if (event.data) return { n: { body: event.data.text() }, source: 'data' }
  }
  const proposed = (event as PushEvent & { notification?: ProposedNotification }).notification
  if (proposed?.title)
    return {
      n: { title: proposed.title, body: proposed.body, tag: proposed.tag, navigate: proposed.navigate ?? proposed.data?.url },
      source: 'proposed',
    }
  return { n: {}, source: 'none' }
}

self.addEventListener('push', (event) => {
  const started = Date.now()
  const { n, source } = readPayload(event)
  const original = { title: n.title || 'Gym Fuel', body: n.body ?? '' }
  event.waitUntil(
    (async () => {
      let result: PushDiagnostics['result'] = 'personalized'
      let detail = ''
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000))
      const composed = await Promise.race([
        composeNotification({ ...original, tag: n.tag }).catch((e: unknown) => {
          result = 'failed'
          detail = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
          return null
        }),
        timeout,
      ])
      if (!composed && result === 'personalized') result = 'timeout'
      const text = composed ?? original
      await self.registration.showNotification(text.title, {
        body: text.body,
        tag: n.tag,
        icon: 'pwa-192x192.png',
        badge: 'pwa-64x64.png',
        data: { url: n.navigate ?? '' },
      })
      // Shown on Settings → Reminders, so problems on the phone can be diagnosed.
      await recordPush({ at: started, ms: Date.now() - started, tag: n.tag ?? '', source, result, detail }).catch(() => {})
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = String(event.notification.data?.url ?? '')
  // Absolute URL from the Worker, or a hash route relative to the app.
  const target = /^https?:/.test(url) ? url : new URL(self.registration.scope + url).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const existing = windows[0]
      if (existing) {
        await existing.focus()
        if ('navigate' in existing) await existing.navigate(target).catch(() => {})
        return
      }
      await self.clients.openWindow(target)
    })(),
  )
})
