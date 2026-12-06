import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { HardDriveDownload } from 'lucide-react'
import { db } from '../../db/schema'
import { getSetting, setSetting } from '../../db/settings'
import { makeBackupFile } from '../../db/backup'
import { daysSince, todayISO } from '../../lib/dates'
import { saveFile } from '../../lib/saveFile'

const REMIND_AFTER_DAYS = 7
const SNOOZE_MS = 3 * 86_400_000

/** "Back up your data" banner: shown when the last backup is a week old (or never), unless snoozed. */
export default function BackupReminder() {
  const navigate = useNavigate()
  const state = useLiveQuery(async () => {
    const [last, snoozedUntil, entries] = await Promise.all([
      getSetting('lastBackupAt'),
      getSetting('backupSnoozedUntil'),
      db.entries.count(),
    ])
    // Decided here (not during render) so the clock is read once per data change.
    const now = Date.now()
    const since = daysSince(last, now)
    const due = since === null || since >= REMIND_AFTER_DAYS
    return { show: entries > 0 && due && now >= snoozedUntil, since }
  })
  if (!state?.show) return null
  const { since } = state

  const backUp = async () => {
    const file = await makeBackupFile(todayISO())
    const result = await saveFile(file)
    if (result === 'shared' || result === 'downloaded') await setSetting('lastBackupAt', Date.now())
    // iOS refused the share sheet (took too long after the tap): finish from Settings.
    else if (result === 'needs-tap') navigate('/settings?section=backup')
  }

  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-amber-400/10 p-3 ring-1 ring-amber-400/20">
      <HardDriveDownload size={22} className="shrink-0 text-amber-300" aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-amber-100">
        {since === null ? 'You haven’t backed up yet.' : `Last backup ${since} days ago.`}{' '}
        <span className="text-amber-200/70">iOS can clear app data.</span>
      </p>
      <button
        onClick={() => setSetting('backupSnoozedUntil', Date.now() + SNOOZE_MS)}
        className="h-10 shrink-0 rounded-xl px-2 text-sm text-amber-200/80"
      >
        Later
      </button>
      <button onClick={backUp} className="h-10 shrink-0 rounded-xl bg-amber-300 px-3 text-sm font-semibold text-neutral-950">
        Back up
      </button>
    </div>
  )
}
