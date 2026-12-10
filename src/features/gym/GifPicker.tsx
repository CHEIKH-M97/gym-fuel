import { useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { addGifs, type AddGifsResult } from '../../db/gifs'

interface Props {
  label: string
  /** Exercise number: the file is for this exercise. Without it, GIFs and ZIPs can be picked and are matched by name. */
  number?: string
}

/** Button that saves GIF files from this phone into the app. */
export default function GifPicker({ label, number }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<AddGifsResult | null>(null)

  const pick = async (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    setProgress({ done: 0, total: 0 })
    setResult(null)
    try {
      setResult(await addGifs(files, number, (done, total) => setProgress({ done, total })))
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <button
        onClick={() => input.current?.click()}
        disabled={!!progress}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-800 px-4 font-semibold text-neutral-50 active:bg-neutral-700 disabled:text-neutral-400"
      >
        <ImagePlus size={20} aria-hidden />
        <span className="tabular-nums">
          {!progress ? label : progress.total > 1 ? `Saving ${progress.done} of ${progress.total}…` : 'Saving…'}
        </span>
      </button>
      {progress && progress.total > 1 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
          <div className="h-full bg-lime-400" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept={number ? 'image/gif,image/webp' : 'image/gif,image/webp,.zip,application/zip'}
        multiple={!number}
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files).finally(() => {
            // Cleared so the same file can be picked again.
            if (input.current) input.current.value = ''
          })
        }}
      />
      {result && (
        <div role="status" className="mt-2 text-sm">
          {result.added > 0 && (
            <p className="text-lime-300">{result.added === 1 ? 'GIF saved on this phone.' : `${result.added} GIFs saved on this phone.`}</p>
          )}
          {result.problems.slice(0, 4).map((p) => (
            <p key={p} className="break-words text-amber-300">
              {p}
            </p>
          ))}
          {result.problems.length > 4 && <p className="text-amber-300">…and {result.problems.length - 4} more.</p>}
        </div>
      )}
    </div>
  )
}
