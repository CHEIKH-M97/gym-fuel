import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { db } from '../../db/schema'
import { useSetting } from '../../db/settings'
import { setDayType, useDayType } from '../../db/days'
import type { Entry } from '../../db/types'
import { addDays, prettyDate } from '../../lib/dates'
import { sumEntries } from '../../lib/macros'
import { useToday } from '../../lib/useToday'
import Page, { Card } from '../../components/Page'
import MealGroups from '../entries/MealGroups'
import EntryEditSheet from '../entries/EntryEditSheet'
import DayTypeToggle from '../today/DayTypeToggle'
import ProgressCard from '../today/ProgressCard'

/** A past (or current) day: same view as Today, editable, reachable from History. */
export default function DayPage() {
  const { date = '' } = useParams()
  const today = useToday()
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).sortBy('createdAt'), [date])
  const dayType = useDayType(date)
  const targets = useSetting('targets')
  const [editing, setEditing] = useState<Entry | null>(null)

  if (!valid) return <Navigate to="/history" replace />
  if (date === today) return <Navigate to="/" replace />

  const prev = addDays(date, -1)
  const next = addDays(date, 1)
  const nav = 'grid size-10 place-items-center rounded-full bg-neutral-900 ring-1 ring-white/10 active:bg-neutral-800'

  return (
    <Page
      title={prettyDate(date)}
      back={{ to: '/history', label: 'History' }}
      action={
        <div className="flex gap-2">
          <Link to={`/history/${prev}`} aria-label="Previous day" className={nav}>
            <ChevronLeft size={20} />
          </Link>
          {/* The day after yesterday is today, which lives on the Today tab. */}
          <Link to={next === today ? '/' : `/history/${next}`} aria-label="Next day" className={nav}>
            <ChevronRight size={20} />
          </Link>
        </div>
      }
    >
      <div className="mb-4 flex justify-end">
        <DayTypeToggle value={dayType} onChange={(t) => setDayType(date, t)} />
      </div>

      <ProgressCard totals={sumEntries(entries ?? [])} target={targets[dayType]} />

      <div className="mt-4">
        {entries && entries.length > 0 && <MealGroups entries={entries} onSelect={setEditing} />}
        {entries && entries.length === 0 && (
          <Card className="text-center">
            <p className="text-neutral-400">Nothing logged on this day.</p>
          </Card>
        )}
      </div>

      <Link
        to={`/log?date=${date}`}
        className="mt-4 flex h-14 items-center justify-center gap-2 rounded-2xl bg-neutral-100 font-semibold text-neutral-950 active:bg-neutral-300"
      >
        <Plus size={20} aria-hidden /> Add food to {prettyDate(date)}
      </Link>

      <EntryEditSheet entry={editing} onClose={() => setEditing(null)} />
    </Page>
  )
}
