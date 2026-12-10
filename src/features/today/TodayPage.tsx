import { useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Settings } from 'lucide-react'
import { db } from '../../db/schema'
import { useSetting } from '../../db/settings'
import { setDayType, useDayType } from '../../db/days'
import { MEAL_LABELS, type Entry } from '../../db/types'
import type { TemplateDraft } from '../../db/logging'
import { sumEntries } from '../../lib/macros'
import { prettyDate } from '../../lib/dates'
import { loadStreak } from '../../lib/streak'
import { useToday } from '../../lib/useToday'
import Page, { Card } from '../../components/Page'
import MealGroups from '../entries/MealGroups'
import EntryEditSheet from '../entries/EntryEditSheet'
import TemplateEditSheet from '../favorites/TemplateEditSheet'
import DayTypeToggle from './DayTypeToggle'
import ProgressCard from './ProgressCard'
import StreakBadge from './StreakBadge'
import BackupReminder from './BackupReminder'

export default function TodayPage() {
  const today = useToday()
  const entries = useLiveQuery(() => db.entries.where('date').equals(today).sortBy('createdAt'), [today])
  const dayType = useDayType(today)
  const targets = useSetting('targets')
  const streak = useLiveQuery(() => loadStreak(today), [today])
  const [editing, setEditing] = useState<Entry | null>(null)
  const [newFavorite, setNewFavorite] = useState<TemplateDraft | null>(null)

  const totals = sumEntries(entries ?? [])

  return (
    <Page
      title="Today"
      action={
        <div className="flex items-center gap-1">
          {streak && <StreakBadge streak={streak} />}
          <Link to="/settings" aria-label="Settings" className="-mr-2.5 grid h-11 w-11 place-items-center rounded-full text-neutral-400 active:bg-neutral-800">
            <Settings size={24} aria-hidden />
          </Link>
        </div>
      }
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="text-neutral-400">{prettyDate(today)}</span>
        <DayTypeToggle value={dayType} onChange={(t) => setDayType(today, t)} />
      </div>

      <BackupReminder />

      <ProgressCard totals={totals} target={targets[dayType]} />

      <div className="mt-4">
        {entries && entries.length > 0 && <MealGroups
            entries={entries}
            onSelect={setEditing}
            onSaveFavorite={(meal, items) =>
              setNewFavorite({
                name: `My ${MEAL_LABELS[meal].toLowerCase()}`,
                meal,
                // Only items that still come from the library can be saved.
                items: items.flatMap((e) => (e.foodId !== undefined ? [{ foodId: e.foodId, qty: e.qty }] : [])),
              })
            }
          />}
        {entries && entries.length === 0 && (
          <Card className="text-center">
            <p className="text-neutral-400">Nothing logged yet today.</p>
          </Card>
        )}
      </div>

      <Link
        to="/log"
        className="mt-4 flex h-14 items-center justify-center gap-2 rounded-2xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300"
      >
        <Plus size={20} aria-hidden /> Log food
      </Link>

      <EntryEditSheet entry={editing} onClose={() => setEditing(null)} />
      <TemplateEditSheet draft={newFavorite} onClose={() => setNewFavorite(null)} />
    </Page>
  )
}
