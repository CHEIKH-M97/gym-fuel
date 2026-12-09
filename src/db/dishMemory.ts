import { getSetting, setSetting } from './settingsStore'
import { normalize } from '../lib/text'
import type { DishMemory, ProposalItem } from './types'

const LIMIT = 40

/** The user changed the coach's numbers for this item (a different quantity alone doesn't count). */
export function wasCorrected(item: ProposalItem): boolean {
  return item.ai !== undefined && (item.p !== item.ai.p || item.c !== item.ai.c || item.f !== item.ai.f)
}

/** Remember the user's numbers, newest first, one per dish name. The coach starts from them next time. */
export async function rememberCorrections(items: ProposalItem[]): Promise<void> {
  const corrected = items.filter(wasCorrected)
  if (!corrected.length) return
  const now = Date.now()
  const fresh: DishMemory[] = corrected.map((i) => ({ name: i.name, servingLabel: i.servingLabel, p: i.p, c: i.c, f: i.f, at: now }))
  const names = new Set(fresh.map((m) => normalize(m.name)))
  const old = (await getSetting('dishMemory')).filter((m) => !names.has(normalize(m.name)))
  await setSetting('dishMemory', [...fresh, ...old].slice(0, LIMIT))
}

export async function forgetDish(name: string): Promise<void> {
  await setSetting('dishMemory', (await getSetting('dishMemory')).filter((m) => m.name !== name))
}
