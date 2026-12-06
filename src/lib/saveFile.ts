export type SaveResult = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap'

/** Phones/tablets: the share sheet ("Save to Files", AirDrop…) is the way to keep a file. */
const preferShare = () => window.matchMedia('(pointer: coarse)').matches

/**
 * Save a generated file. On iPhone this opens the share sheet; elsewhere it downloads.
 *
 * The share sheet needs a fresh user tap. If preparing the file took too long and the
 * browser refuses, this returns 'needs-tap': show a "Save" button and call again from it.
 */
export async function saveFile(file: File): Promise<SaveResult> {
  if (preferShare() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (err) {
      const name = (err as DOMException)?.name
      if (name === 'AbortError') return 'cancelled'
      if (name === 'NotAllowedError') return 'needs-tap'
      // Any other failure: fall through to a regular download.
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}

/** "gym-fuel-backup-2026-12-07.json" style names. */
export const datedName = (prefix: string, ext: string, date: string) => `${prefix}-${date}.${ext}`
