import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { BellRing, ChevronRight } from 'lucide-react'
import { db } from '../../db/schema'
import Page, { Card } from '../../components/Page'
import TargetsCard from './TargetsCard'
import BackupCard from './BackupCard'
import AiCard from './AiCard'
import GifsCard from './GifsCard'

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
    <Page title="Settings" back={{ to: '/', label: 'Today' }}>
      <div className="space-y-4">
        <TargetsCard />
        <AiCard />
        <Link
          to="/settings/reminders"
          className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 ring-1 ring-white/5 active:bg-neutral-800"
        >
          <BellRing size={20} className="shrink-0 text-lime-400" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Reminders</span>
            <span className="block text-sm text-neutral-400">Gym schedule, meal reminders, smart nudges</span>
          </span>
          <ChevronRight size={18} className="text-neutral-600" aria-hidden />
        </Link>
        <GifsCard />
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
    </Page>
  )
}
