import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { buildStatus, pushActive, syncConfig, syncStatus } from './client'
import { getSetting } from '../db/settingsStore'
import { useToday } from '../lib/useToday'

/**
 * Keeps the Worker up to date in the background while the app is open:
 * - the reminder schedule, whenever it changes;
 * - Layer 3 checkmarks for today, whenever the log changes (only if smart skipping is on).
 * Failures are silent; the next change (or app open) retries.
 */
export default function PushSync() {
  const today = useToday()
  // Recomputed whenever entries, targets, day type or settings change. Small JSON strings only.
  const statusKey = useLiveQuery(async () => JSON.stringify(await buildStatus(today)), [today])
  const configKey = useLiveQuery(async () => JSON.stringify(await getSetting('pushConfig')))

  useEffect(() => {
    if (!configKey) return
    const t = setTimeout(async () => {
      if (await pushActive()) await syncConfig().catch(() => {})
    }, 800)
    return () => clearTimeout(t)
  }, [configKey])

  useEffect(() => {
    if (!statusKey) return
    const t = setTimeout(async () => {
      if (await pushActive()) await syncStatus().catch(() => {})
    }, 800)
    return () => clearTimeout(t)
  }, [statusKey])

  return null
}
