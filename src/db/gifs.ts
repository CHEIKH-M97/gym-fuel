import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './schema'
import type { ExerciseGif } from './types'
import { readZip } from '../lib/zip'

// The user's own exercise GIFs, by exercise number. They are picked from files on the phone and stay in this
// phone's database: never uploaded, never part of the app or of backups.

/** Exercise number → when its GIF was saved. */
export type SavedGifs = Map<string, number>

const MAX_BYTES = 5_000_000
/** GIFs written to the database at a time. */
const BATCH = 25

/** Which exercises have a GIF (without loading the GIFs). undefined while loading. */
export function useSavedGifs(): SavedGifs | undefined {
  return useLiveQuery(async () => new Map((await db.gifs.orderBy('[id+addedAt]').keys()) as unknown as [string, number][]))
}

/** Image URL of one GIF, kept in memory only while `wanted`. */
export function useGifUrl(number: string, savedAt: number | undefined, wanted = true): string | undefined {
  const [url, setUrl] = useState<string>()
  const active = wanted && savedAt !== undefined
  useEffect(() => {
    if (!active) return
    let cancelled = false
    let created: string | undefined
    void db.gifs.get(number).then((row) => {
      if (cancelled || !row) return
      created = URL.createObjectURL(new Blob([row.data], { type: row.type }))
      setUrl(created)
    })
    return () => {
      cancelled = true
      if (created) URL.revokeObjectURL(created)
      setUrl(undefined)
    }
  }, [number, savedAt, active])
  return active ? url : undefined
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
  /** Readable reasons for files that weren't added. */
  problems: string[]
}

interface Source {
  name: string
  size: number
  read: () => Promise<ArrayBuffer>
}

/**
 * Save GIF files, or ZIPs containing them. With `number`, the file is for that exercise whatever its name;
 * otherwise files are matched by the four digits their name starts with.
 */
export async function addGifs(files: File[], number?: string, onProgress?: (done: number, total: number) => void): Promise<AddGifsResult> {
  const result: AddGifsResult = { added: 0, problems: [] }
  // Ask iOS to keep the app's storage; it's fine if it refuses.
  await navigator.storage?.persist?.().catch(() => false)

  const { gifNumbers } = await import('../data/library')
  const numberOf = (name: string) => {
    const digits = /^(\d{4})(?!\d)/.exec(name)?.[1]
    return number ?? (digits && gifNumbers.has(digits) ? digits : undefined)
  }

  const sources: Source[] = []
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      try {
        // A ZIP can hold anything: take the GIFs that match and ignore the rest.
        const found = (await readZip(file)).filter((e) => /\.(?:gif|webp)$/i.test(e.name) && numberOf(e.name))
        if (!found.length) result.problems.push(`${file.name}: no exercise GIFs inside.`)
        sources.push(...found)
      } catch {
        result.problems.push(`${file.name}: couldn’t be opened.`)
      }
    } else if (numberOf(file.name)) sources.push({ name: file.name, size: file.size, read: () => file.arrayBuffer() })
    else result.problems.push(`${file.name}: no exercise matches this name.`)
  }

  let batch: ExerciseGif[] = []
  const save = async () => {
    await db.gifs.bulkPut(batch)
    result.added += batch.length
    batch = []
  }
  onProgress?.(0, sources.length)
  for (const [i, s] of sources.entries()) {
    try {
      if (s.size > MAX_BYTES) {
        result.problems.push(`${s.name}: larger than 5 MB.`)
        continue
      }
      const data = await s.read()
      const type = imageType(data)
      if (!type) {
        result.problems.push(`${s.name}: not an animated GIF.`)
        continue
      }
      batch.push({ id: numberOf(s.name)!, data, type, addedAt: Date.now() })
      if (batch.length >= BATCH || i === sources.length - 1) await save()
    } catch (e) {
      if (/quota/i.test(`${(e as Error).name} ${(e as Error).message}`)) {
        result.problems.push('Your phone’s storage for this app is full.')
        return result
      }
      batch = []
      result.problems.push(`${s.name}: couldn’t be saved.`)
    } finally {
      onProgress?.(i + 1, sources.length)
    }
  }
  if (batch.length) await save()
  return result
}

export const removeGif = (number: string) => db.gifs.delete(number)
export const removeAllGifs = () => db.gifs.clear()
