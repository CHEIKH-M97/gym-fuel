import Dexie, { type EntityTable } from 'dexie'
import type { ChatMessage, DayInfo, Entry, ExerciseGif, Food, MealTemplate, Reminder, SettingRow } from './types'
import { populate } from './seed'

export type GymFuelDB = Dexie & {
  foods: EntityTable<Food, 'id'>
  entries: EntityTable<Entry, 'id'>
  templates: EntityTable<MealTemplate, 'id'>
  days: EntityTable<DayInfo, 'date'>
  settings: EntityTable<SettingRow, 'key'>
  reminders: EntityTable<Reminder, 'id'>
  chat: EntityTable<ChatMessage, 'id'>
  gifs: EntityTable<ExerciseGif, 'id'>
}

export const db = new Dexie('gym-fuel') as GymFuelDB

// Only indexed fields are listed here; other properties are stored as-is.
// To add tables, add a `db.version(n)` below. Existing tables are kept untouched by a version bump.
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

// v3: the user's own exercise GIFs (stay on the device, not part of backups).
db.version(3).stores({
  gifs: 'id, [id+addedAt]',
})

// Runs exactly once, when the database is first created on this device.
db.on('populate', populate)
