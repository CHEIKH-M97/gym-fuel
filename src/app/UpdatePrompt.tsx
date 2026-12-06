import { useRegisterSW } from 'virtual:pwa-register/react'

/** Shows a banner when a new version of the app has been deployed. */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // iOS keeps standalone apps alive for a long time: check for updates hourly.
      if (reg) setInterval(() => reg.update(), 60 * 60 * 1000)
    },
    onRegisterError(err) {
      console.error('Service worker registration failed', err)
    },
  })

  if (!needRefresh) return null
  return (
    <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-neutral-800 p-3 shadow-lg ring-1 ring-white/10">
      <p className="flex-1 text-sm">A new version is available.</p>
      <button className="rounded-xl px-3 py-2 text-sm text-neutral-400" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
      <button
        className="rounded-xl bg-lime-400 px-4 py-2 text-sm font-semibold text-neutral-950"
        onClick={() => updateServiceWorker(true)}
      >
        Update
      </button>
    </div>
  )
}
