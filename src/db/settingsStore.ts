// Settings without React, so the service worker can read them too. Hooks live in settings.ts.
import { db } from './schema'
import type { DishMemory, Targets } from './types'
import { DEFAULT_PUSH_CONFIG, normalizeConfig, type PushConfig } from '../push/schedule.ts'
import type { PushDiagnostics } from '../push/compose'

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
  /** Reminder schedule and gym routine (synced to the Worker). */
  pushConfig: DEFAULT_PUSH_CONFIG as PushConfig,
  /** Cached from the Worker so "Enable notifications" can ask for permission right away (iOS needs that). */
  vapidPublicKey: '',
  /** Last config / checkmarks the Worker accepted (JSON), to avoid needless writes. */
  pushConfigSynced: '',
  pushStatusSynced: '',
  /** Written by the service worker for each push it handles. */
  lastPush: null as PushDiagnostics | null,
  /** Version of the built-in Tunisian dishes already added to the library. */
  dishPack: 0,
  /** Dishes whose numbers the user corrected; the coach uses these first. */
  dishMemory: [] as DishMemory[],
  /** Epoch ms of the last JSON export, 0 = never. */
  lastBackupAt: 0,
  /** Epoch ms until which the "back up your data" banner stays hidden. */
  backupSnoozedUntil: 0,
}

export type Settings = typeof SETTING_DEFAULTS
export type SettingKey = keyof Settings

/** Never written to backup files; kept on the device when a backup is restored. */
export const SECRET_SETTING_KEYS: SettingKey[] = [
  'geminiApiKey',
  'workerSecret',
  'vapidPublicKey',
  'pushConfigSynced',
  'pushStatusSynced',
  'lastPush',
]

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const row = await db.settings.get(key)
  const value = (row?.value as Settings[K] | undefined) ?? SETTING_DEFAULTS[key]
  // Stored configs from older versions get any new fields filled in.
  return key === 'pushConfig' ? (normalizeConfig(value) as Settings[K]) : value
}

export async function setSetting<K extends SettingKey>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value })
}
