import { useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { addGifs, type AddGifsResult } from '../../db/gifs'

interface Props {
  label: string
  /** Set on an exercise's page: the file is for this exercise. Without it, several files can be picked and are matched by name. */
  exerciseId?: string
}

/** Button that saves GIF files from this phone into the app. */
export default function GifPicker({ label, exerciseId }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<AddGifsResult | null>(null)

  const pick = async (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    setBusy(true)
    setResult(null)
    try {
      setResult(await addGifs(files, exerciseId))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <button
        onClick={() => input.current?.click()}
        disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-800 px-4 font-semibold text-neutral-50 active:bg-neutral-700 disabled:opacity-50"
      >
        <ImagePlus size={20} aria-hidden /> {busy ? 'Saving…' : label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/gif,image/webp"
        multiple={!exerciseId}
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          // Copied first: clearing the input (so the same file can be picked again) empties its list.
          const picked = e.target.files
          void pick(picked).finally(() => {
            if (input.current) input.current.value = ''
          })
        }}
      />
      {result && (
        <div role="status" className="mt-2 text-sm">
          {result.added > 0 && (
            <p className="text-lime-300">{result.added === 1 ? 'GIF saved on this phone.' : `${result.added} GIFs saved on this phone.`}</p>
          )}
          {result.problems.slice(0, 5).map((p) => (
            <p key={p} className="break-words text-amber-300">
              {p}
            </p>
          ))}
          {result.problems.length > 5 && <p className="text-amber-300">…and {result.problems.length - 5} more.</p>}
        </div>
      )}
    </div>
  )
}
