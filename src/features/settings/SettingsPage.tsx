import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/schema'
import Page, { Card } from '../../components/Page'
import TargetsCard from './TargetsCard'
import BackupCard from './BackupCard'
import AiCard from './AiCard'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export default function SettingsPage() {
  const counts = useLiveQuery(async () => ({
    foods: await db.foods.count(),
    entries: await db.entries.count(),
    templates: await db.templates.count(),
  }))

  // /settings?section=backup (from the Today banner) scrolls to that card.
  const { search } = useLocation()
  const section = new URLSearchParams(search).get('section')
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' })
  }, [section])

  return (
    <Page title="Settings">
      <div className="space-y-4">
        <TargetsCard />
        <AiCard />
        <BackupCard />
        <Card>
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
            <dt className="text-neutral-400">Version</dt>
            <dd>{__APP_VERSION__}</dd>
          </dl>
        </Card>
      </div>
      <p className="mt-4 text-sm text-neutral-500">Reminders arrive in a later step.</p>
    </Page>
  )
}
