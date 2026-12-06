import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Download, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react'
import { buildMealLogCsv, BackupError, makeBackupFile, parseBackup, restoreBackup, type Backup, type BackupSummary } from '../../db/backup'
import { setSetting, useSetting } from '../../db/settings'
import { daysSince, prettyDate, todayISO } from '../../lib/dates'
import { datedName, saveFile, type SaveResult } from '../../lib/saveFile'
import { Card } from '../../components/Page'

type Status = { kind: 'ok' | 'error'; text: string } | null

export default function BackupCard() {
  const lastBackupAt = useSetting('lastBackupAt')
  const [status, setStatus] = useState<Status>(null)
  // A file that is ready but needs one more tap before iOS will open the share sheet.
  const [pending, setPending] = useState<{ file: File; isBackup: boolean } | null>(null)
  const [restore, setRestore] = useState<{ backup: Backup; summary: BackupSummary } | null>(null)
  const [confirmRestore, setConfirmRestore] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const finish = async (result: SaveResult, file: File, isBackup: boolean) => {
    if (result === 'needs-tap') return setPending({ file, isBackup })
    setPending(null)
    if (result === 'cancelled') return setStatus(null)
    if (isBackup) await setSetting('lastBackupAt', Date.now())
    setStatus({ kind: 'ok', text: result === 'shared' ? `Shared ${file.name}` : `Saved ${file.name}` })
  }

  const exportJson = async () => {
    setStatus(null)
    const file = await makeBackupFile(todayISO())
    await finish(await saveFile(file), file, true)
  }

  const exportCsv = async () => {
    setStatus(null)
    const file = new File([await buildMealLogCsv()], datedName('gym-fuel-meals', 'csv', todayISO()), { type: 'text/csv' })
    await finish(await saveFile(file), file, false)
  }

  const pickFile = async (file: File | undefined) => {
    setStatus(null)
    setConfirmRestore(false)
    if (!file) return
    try {
      setRestore(parseBackup(await file.text()))
    } catch (err) {
      setRestore(null)
      setStatus({ kind: 'error', text: err instanceof BackupError ? err.message : 'Could not read this file.' })
    } finally {
      if (fileInput.current) fileInput.current.value = '' // allow picking the same file again
    }
  }

  const doRestore = async () => {
    if (!restore) return
    if (!confirmRestore) return setConfirmRestore(true)
    try {
      await restoreBackup(restore.backup)
      setStatus({ kind: 'ok', text: `Restored ${restore.summary.entries} entries and ${restore.summary.foods} foods.` })
    } catch (err) {
      console.error(err)
      setStatus({ kind: 'error', text: 'Restore failed. Your data was not changed.' })
    }
    setRestore(null)
    setConfirmRestore(false)
  }

  const since = daysSince(lastBackupAt)
  const overdue = since === null || since >= 7

  return (
    <Card>
      <h2 id="backup" className="mb-1 font-semibold">
        Backup
      </h2>
      <p className={`mb-4 flex items-center gap-1.5 text-sm ${overdue ? 'text-amber-300' : 'text-neutral-400'}`}>
        {overdue && <AlertTriangle size={14} aria-hidden />}
        Last backup: {since === null ? 'never' : since === 0 ? 'today' : `${since} day${since > 1 ? 's' : ''} ago`}
      </p>

      <div className="space-y-2">
        <button
          onClick={exportJson}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300"
        >
          <Download size={18} aria-hidden /> Export backup (JSON)
        </button>
        <button
          onClick={exportCsv}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-neutral-800 font-medium active:bg-neutral-700"
        >
          <FileSpreadsheet size={18} aria-hidden /> Export meal log (CSV)
        </button>
        <button
          onClick={() => fileInput.current?.click()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-neutral-800 font-medium active:bg-neutral-700"
        >
          <Upload size={18} aria-hidden /> Restore from backup…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Backup file"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
      </div>

      {pending && (
        <button
          onClick={async () => finish(await saveFile(pending.file), pending.file, pending.isBackup)}
          className="mt-3 h-12 w-full rounded-xl bg-neutral-100 font-semibold text-neutral-950"
        >
          Save {pending.file.name}
        </button>
      )}

      {restore && (
        <div className="mt-3 space-y-3 rounded-xl bg-neutral-800/60 p-3 text-sm">
          <p>
            Backup from <strong>{restore.summary.exportedAt ? new Date(restore.summary.exportedAt).toLocaleString('en-GB') : 'unknown date'}</strong>
            <br />
            {restore.summary.entries} entries
            {restore.summary.firstDate &&
              ` (${prettyDate(restore.summary.firstDate)} – ${prettyDate(restore.summary.lastDate!)})`}
            , {restore.summary.foods} foods, {restore.summary.templates} favorites.
          </p>
          <p className="flex gap-2 text-amber-300">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            This replaces everything on this phone. Your Gemini key and Worker secret are kept.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setRestore(null)
                setConfirmRestore(false)
              }}
              className="h-11 rounded-xl bg-neutral-700 px-4 font-medium"
            >
              Cancel
            </button>
            <button
              onClick={doRestore}
              className={`h-11 flex-1 rounded-xl font-semibold ${
                confirmRestore ? 'bg-rose-500 text-white' : 'bg-neutral-100 text-neutral-950'
              }`}
            >
              {confirmRestore ? 'Tap again to replace my data' : 'Restore this backup'}
            </button>
          </div>
        </div>
      )}

      {status && (
        <p role="status" className={`mt-3 text-sm ${status.kind === 'ok' ? 'text-lime-300' : 'text-rose-300'}`}>
          {status.text}
        </p>
      )}

      <p className="mt-4 text-xs text-neutral-500">
        Backups contain your foods, meals, favorites, targets and reminders. Your Gemini API key and Worker secret are
        never included.
      </p>
      <StorageStatus />
    </Card>
  )
}

/** Shows whether the browser promised not to evict our data, with a retry button. */
function StorageStatus() {
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(false))
  }, [])

  const ask = async () => setPersisted((await navigator.storage?.persist?.()) ?? false)

  return (
    <div className="mt-4 flex items-start gap-2 border-t border-white/5 pt-4 text-sm">
      <ShieldCheck size={18} className={`mt-0.5 shrink-0 ${persisted ? 'text-lime-400' : 'text-neutral-500'}`} aria-hidden />
      <div className="flex-1">
        <p>Persistent storage: {persisted === null ? '…' : persisted ? 'granted' : 'not granted'}</p>
        <p className="text-xs text-neutral-500">
          {persisted
            ? 'The browser promised not to clear this app’s data on its own.'
            : 'iOS may still clear data if the phone runs low on space, or if the app is removed from the Home Screen. Export a backup weekly.'}
        </p>
      </div>
      {persisted === false && (
        <button onClick={ask} className="h-9 shrink-0 rounded-lg bg-neutral-800 px-3 text-xs font-semibold">
          Ask again
        </button>
      )}
    </div>
  )
}
