import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting, SETTING_DEFAULTS, type SettingKey, type Settings } from './settingsStore'

export * from './settingsStore'

/** Reactive setting; returns the default while loading. */
export function useSetting<K extends SettingKey>(key: K): Settings[K] {
  return useLiveQuery(() => getSetting(key), [key]) ?? SETTING_DEFAULTS[key]
}
