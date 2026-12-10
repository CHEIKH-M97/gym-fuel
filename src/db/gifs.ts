import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './schema'
import { EXERCISES } from '../data/exercises'

// The user's own exercise GIFs. They are picked from files on the phone and stay in this phone's database:
// never uploaded, never part of the app or of backups.

const MAX_BYTES = 5_000_000

/** Object URLs by "id|addedAt", so each GIF is read from the database once. */
const urls = new Map<string, string>()

/** Exercise id → image URL. undefined while loading. */
export function useGifs(): Map<string, string> | undefined {
  return useLiveQuery(async () => {
    const keys = (await db.gifs.orderBy('[id+addedAt]').keys()) as unknown as [string, number][]
    const result = new Map<string, string>()
    for (const [id, addedAt] of keys) {
      const key = `${id}|${addedAt}`
      let url = urls.get(key)
      if (!url) {
        const row = await db.gifs.get(id)
        if (!row) continue
        url = URL.createObjectURL(new Blob([row.data], { type: row.type }))
        urls.set(key, url)
      }
      result.set(id, url)
    }
    return result
  })
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Which exercise a file is for: by its number ("0025-abc.gif"), or by name ("bench-press.gif"). */
function exerciseForFile(name: string): string | undefined {
  const number = /^(\d{4})(?!\d)/.exec(name)?.[1]
  const base = slug(name.replace(/\.[a-z0-9]+$/i, ''))
  return EXERCISES.find((e) => (number && e.gif === number) || base === e.id || base === slug(e.name))?.id
}

/** The real type, from the file's first bytes. null = not a GIF or WebP (e.g. turned into a still JPEG on the way). */
function imageType(data: ArrayBuffer): string | null {
  const head = String.fromCharCode(...new Uint8Array(data.slice(0, 12)))
  if (head.startsWith('GIF8')) return 'image/gif'
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'image/webp'
  return null
}

export interface AddGifsResult {
  added: number
  /** Readable reasons, one per file that wasn't added. */
  problems: string[]
}

/** Save GIF files. With `exerciseId`, the file is for that exercise whatever its name. */
export async function addGifs(files: File[], exerciseId?: string): Promise<AddGifsResult> {
  const result: AddGifsResult = { added: 0, problems: [] }
  // Ask iOS to keep the app's storage; it's fine if it refuses.
  await navigator.storage?.persist?.().catch(() => false)
  for (const file of files) {
    const id = exerciseId ?? exerciseForFile(file.name)
    if (!id) {
      result.problems.push(`${file.name}: no exercise matches this name.`)
      continue
    }
    if (file.size > MAX_BYTES) {
      result.problems.push(`${file.name}: larger than 5 MB.`)
      continue
    }
    try {
      const data = await file.arrayBuffer()
      const type = imageType(data)
      if (!type) {
        result.problems.push(`${file.name}: not an animated GIF.`)
        continue
      }
      await db.gifs.put({ id, data, type, addedAt: Date.now() })
      result.added++
    } catch (e) {
      result.problems.push(`${file.name}: couldn’t be saved${(e as Error).name === 'QuotaExceededError' ? ' (storage is full)' : ''}.`)
    }
  }
  return result
}

export const removeGif = (id: string) => db.gifs.delete(id)
export const removeAllGifs = () => db.gifs.clear()
