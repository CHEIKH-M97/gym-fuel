import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './schema'
import type { Targets } from './types'

/** Every setting with its default. Settings are only stored once changed. */
export const SETTING_DEFAULTS = {
  targets: {
    training: { kcal: 2600, p: 160, c: 310, f: 80 },
    rest: { kcal: 2300, p: 160, c: 240, f: 78 },
  } as Targets,
  geminiApiKey: '',
  geminiModel: '',
  workerUrl: '',
  workerSecret: '',
  /** Epoch ms of the last JSON export, 0 = never. */
  lastBackupAt: 0,
  /** Epoch ms until which the "back up your data" banner stays hidden. */
  backupSnoozedUntil: 0,
}

/** Never written to backup files; kept on the device when a backup is restored. */
export const SECRET_SETTING_KEYS: SettingKey[] = ['geminiApiKey', 'workerSecret']

export type Settings = typeof SETTING_DEFAULTS
export type SettingKey = keyof Settings

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const row = await db.settings.get(key)
  return (row?.value as Settings[K] | undefined) ?? SETTING_DEFAULTS[key]
}

export async function setSetting<K extends SettingKey>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value })
}

/** Reactive setting; returns the default while loading. */
export function useSetting<K extends SettingKey>(key: K): Settings[K] {
  return useLiveQuery(() => getSetting(key), [key]) ?? SETTING_DEFAULTS[key]
}
