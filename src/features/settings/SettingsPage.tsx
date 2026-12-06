import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/schema'
import Page, { Card } from '../../components/Page'
import TargetsCard from './TargetsCard'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export default function SettingsPage() {
  const counts = useLiveQuery(async () => ({
    foods: await db.foods.count(),
    entries: await db.entries.count(),
    templates: await db.templates.count(),
  }))
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted)
  }, [])

  return (
    <Page title="Settings">
      <TargetsCard />
      <Card className="mt-4">
        <h2 className="mb-2 font-semibold">App status</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
          <dt className="text-neutral-400">Foods in library</dt>
          <dd>{counts?.foods ?? '…'}</dd>
          <dt className="text-neutral-400">Logged entries</dt>
          <dd>{counts?.entries ?? '…'}</dd>
          <dt className="text-neutral-400">Favorites</dt>
          <dd>{counts?.templates ?? '…'}</dd>
          <dt className="text-neutral-400">Installed to Home Screen</dt>
          <dd>{isStandalone() ? 'Yes' : 'No'}</dd>
          <dt className="text-neutral-400">Persistent storage</dt>
          <dd>{persisted === null ? '…' : persisted ? 'Granted' : 'Not granted'}</dd>
          <dt className="text-neutral-400">Version</dt>
          <dd>{__APP_VERSION__}</dd>
        </dl>
      </Card>
      <p className="mt-4 text-sm text-neutral-500">AI key, reminders and backup settings arrive in later steps.</p>
    </Page>
  )
}
