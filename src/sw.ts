/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { composeNotification } from './push/compose'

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
// The Worker sends a Declarative Web Push message (iOS 18.4+ can show it without this code):
//   { web_push: 8030, notification: { title, body, navigate, tag } }
// Here the generic text is replaced with numbers from the local database. If that fails or is slow,
// the original text is shown. iOS requires a notification for every push, so one is always shown.
interface DeclarativeNotification {
  title?: string
  body?: string
  tag?: string
  navigate?: string
}

function readPayload(event: PushEvent): DeclarativeNotification {
  try {
    const data = event.data?.json() as { notification?: DeclarativeNotification; title?: string; body?: string; url?: string } | undefined
    if (data?.notification) return data.notification
    return { title: data?.title, body: data?.body, navigate: data?.url }
  } catch {
    return { body: event.data?.text() }
  }
}

self.addEventListener('push', (event) => {
  const n = readPayload(event)
  const original = { title: n.title || 'Gym Fuel', body: n.body ?? '' }
  event.waitUntil(
    (async () => {
      const timeout = new Promise<typeof original>((resolve) => setTimeout(() => resolve(original), 3000))
      const text = await Promise.race([composeNotification({ ...original, tag: n.tag }).catch(() => original), timeout])
      await self.registration.showNotification(text.title, {
        body: text.body,
        tag: n.tag,
        icon: 'pwa-192x192.png',
        badge: 'pwa-64x64.png',
        data: { url: n.navigate ?? '' },
      })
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
