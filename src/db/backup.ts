import { db } from './schema'
import { SECRET_SETTING_KEYS } from './settingsStore'
import { MEALS, MEAL_LABELS, type DayInfo, type Entry, type Food, type MealTemplate, type Reminder, type SettingRow } from './types'
import { dayTypeFor } from './dayType'
import { getSetting } from './settingsStore'
import { ensureDishes } from './dishes'
import { entryTotals } from '../lib/macros'

/** Bump when the backup format changes in a way older versions can't read. */
export const BACKUP_FORMAT = 1

export interface BackupData {
  foods: Food[]
  entries: Entry[]
  templates: MealTemplate[]
  days: DayInfo[]
  settings: SettingRow[]
  reminders: Reminder[]
}

export interface Backup {
  app: 'gym-fuel'
  format: number
  /** Dexie schema version at export time. */
  schema: number
  exportedAt: string
  data: BackupData
}

export interface BackupSummary {
  exportedAt: string
  foods: number
  entries: number
  templates: number
  firstDate?: string
  lastDate?: string
}

// ---- Export ----

export async function buildBackup(): Promise<Backup> {
  const secrets = new Set<string>(SECRET_SETTING_KEYS)
  const [foods, entries, templates, days, settings, reminders] = await Promise.all([
    db.foods.toArray(),
    db.entries.toArray(),
    db.templates.toArray(),
    db.days.toArray(),
    db.settings.toArray(),
    db.reminders.toArray(),
  ])
  return {
    app: 'gym-fuel',
    format: BACKUP_FORMAT,
    schema: db.verno,
    exportedAt: new Date().toISOString(),
    data: {
      foods,
      entries,
      templates,
      days,
      // Secrets (API key, Worker secret) never leave the device in a backup file.
      settings: settings.filter((s) => !secrets.has(s.key)),
      reminders,
    },
  }
}

// ---- Import ----

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isDate = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)

function checkRows<T>(rows: unknown, name: string, valid: (r: Record<string, unknown>) => boolean): T[] {
  if (!Array.isArray(rows)) throw new BackupError(`Missing “${name}” in the backup.`)
  const bad = rows.findIndex((r) => !isObj(r) || !valid(r))
  if (bad >= 0) throw new BackupError(`Backup has an invalid ${name} row (#${bad + 1}).`)
  return rows as T[]
}

/** Parse and validate a backup file. Throws BackupError with a readable message. */
export function parseBackup(text: string): { backup: Backup; summary: BackupSummary } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError('This file is not valid JSON.')
  }
  if (!isObj(raw) || raw.app !== 'gym-fuel' || !isObj(raw.data))
    throw new BackupError('This is not a Gym Fuel backup file.')
  if (!isNum(raw.format) || raw.format > BACKUP_FORMAT)
    throw new BackupError('This backup was made by a newer version of the app. Update the app first.')

  const d = raw.data
  const macrosOk = (r: Record<string, unknown>) => isNum(r.p) && isNum(r.c) && isNum(r.f)
  const data: BackupData = {
    foods: checkRows<Food>(d.foods, 'foods', (r) => isNum(r.id) && isStr(r.name) && isStr(r.servingLabel) && macrosOk(r)),
    entries: checkRows<Entry>(
      d.entries,
      'entries',
      (r) =>
        isDate(r.date) &&
        MEALS.includes(r.meal as Entry['meal']) &&
        isStr(r.name) &&
        isNum(r.qty) &&
        isNum(r.kcal) &&
        macrosOk(r),
    ),
    templates: checkRows<MealTemplate>(d.templates, 'favorites', (r) => isStr(r.name) && Array.isArray(r.items)),
    days: checkRows<DayInfo>(d.days, 'days', (r) => isDate(r.date) && (r.dayType === 'training' || r.dayType === 'rest')),
    settings: checkRows<SettingRow>(d.settings ?? [], 'settings', (r) => isStr(r.key)),
    reminders: checkRows<Reminder>(d.reminders ?? [], 'reminders', (r) => isStr(r.label) && isStr(r.time)),
  }

  const dates = data.entries.map((e) => e.date).sort()
  const backup: Backup = {
    app: 'gym-fuel',
    format: raw.format,
    schema: isNum(raw.schema) ? raw.schema : 1,
    exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '',
    data,
  }
  return {
    backup,
    summary: {
      exportedAt: backup.exportedAt,
      foods: data.foods.length,
      entries: data.entries.length,
      templates: data.templates.length,
      firstDate: dates[0],
      lastDate: dates[dates.length - 1],
    },
  }
}

/** Replace ALL data with the backup, in one transaction. Secrets on this device are kept. */
export async function restoreBackup(backup: Backup): Promise<void> {
  const secrets = new Set<string>(SECRET_SETTING_KEYS)
  const { foods, entries, templates, days, settings, reminders } = backup.data
  await db.transaction('rw', [db.foods, db.entries, db.templates, db.days, db.settings, db.reminders], async () => {
    const current = await db.settings.toArray()
    const keptSecrets = current.filter((s) => secrets.has(s.key))
    // The file being restored is itself a backup: "last backup" is the newer of this
    // device's value and the file's own export time (it was written before being saved).
    const lastHere = Number(current.find((s) => s.key === 'lastBackupAt')?.value) || 0
    const lastBackupAt = Math.max(lastHere, Date.parse(backup.exportedAt) || 0)
    await Promise.all([
      db.foods.clear(),
      db.entries.clear(),
      db.templates.clear(),
      db.days.clear(),
      db.settings.clear(),
      db.reminders.clear(),
    ])
    await db.foods.bulkAdd(foods)
    await db.entries.bulkAdd(entries)
    await db.templates.bulkAdd(templates)
    await db.days.bulkAdd(days)
    await db.settings.bulkAdd([
      ...settings.filter((s) => !secrets.has(s.key) && s.key !== 'lastBackupAt'),
      ...keptSecrets,
      ...(lastBackupAt ? [{ key: 'lastBackupAt', value: lastBackupAt }] : []),
    ])
    await db.reminders.bulkAdd(reminders)
  })
  // Backups from before the Tunisian dishes existed don't contain them.
  await ensureDishes()
}

// ---- CSV ----

const csvCell = (v: string | number) => {
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const r1 = (n: number) => Math.round(n * 10) / 10

/** Meal log as CSV (one row per entry, totals for the logged quantity). Starts with a BOM so Excel reads "é" correctly. */
export async function buildMealLogCsv(): Promise<string> {
  const [entries, days, pushConfig] = await Promise.all([db.entries.toArray(), db.days.toArray(), getSetting('pushConfig')])
  const types = new Map(days.map((d) => [d.date, d.dayType]))
  entries.sort((a, b) => a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || a.createdAt - b.createdAt)
  const header = ['date', 'day_type', 'meal', 'food', 'qty', 'serving', 'kcal', 'protein_g', 'carbs_g', 'fat_g']
  const rows = entries.map((e) => {
    const t = entryTotals(e)
    return [
      e.date,
      dayTypeFor(e.date, types.get(e.date), pushConfig.gym),
      MEAL_LABELS[e.meal],
      e.name,
      e.qty,
      e.servingLabel,
      Math.round(t.kcal),
      r1(t.p),
      r1(t.c),
      r1(t.f),
    ]
  })
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** The full backup as a ready-to-save file, e.g. gym-fuel-backup-2026-12-07.json. */
export async function makeBackupFile(date: string): Promise<File> {
  const backup = await buildBackup()
  return new File([JSON.stringify(backup, null, 1)], `gym-fuel-backup-${date}.json`, { type: 'application/json' })
}
