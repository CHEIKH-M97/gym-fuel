import Dexie, { type EntityTable } from 'dexie'
import type { ChatMessage, DayInfo, Entry, Food, MealTemplate, Reminder, SettingRow } from './types'
import { populate } from './seed'

export type GymFuelDB = Dexie & {
  foods: EntityTable<Food, 'id'>
  entries: EntityTable<Entry, 'id'>
  templates: EntityTable<MealTemplate, 'id'>
  days: EntityTable<DayInfo, 'date'>
  settings: EntityTable<SettingRow, 'key'>
  reminders: EntityTable<Reminder, 'id'>
  chat: EntityTable<ChatMessage, 'id'>
}

export const db = new Dexie('gym-fuel') as GymFuelDB

// Only indexed fields are listed here; other properties are stored as-is.
// v3 (workouts, body tracking): add `db.version(3).stores({ exercises: ..., workouts: ..., sets: ..., bodyMetrics: ... })`
// below. Existing tables are kept untouched by a version bump.
db.version(1).stores({
  foods: '++id, name, barcode, updatedAt',
  entries: '++id, date, [date+meal], foodId',
  templates: '++id, name',
  days: 'date',
  settings: 'key',
  reminders: '++id',
})

// v2: Coach chat history (stays on the device, not part of backups).
db.version(2).stores({
  chat: '++id, createdAt',
})

// Runs exactly once, when the database is first created on this device.
db.on('populate', populate)
