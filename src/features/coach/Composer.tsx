import { useRef, useState, type FormEvent, type RefObject } from 'react'
import { ArrowUp, Camera, Square, WifiOff, X } from 'lucide-react'
import { resizeImage } from '../../lib/image'
import { QUICK_PROMPTS } from './prompts'

interface Props {
  busy: boolean
  online: boolean
  /** Hidden on the welcome screen, which has its own buttons. */
  showPrompts: boolean
  fileInput: RefObject<HTMLInputElement | null>
  onSend: (text: string, image?: string) => Promise<void>
  onStop: () => void
}

/** The floating message box above the tab bar. */
export default function Composer({ busy, online, showPrompts, fileInput, onSend, onStop }: Props) {
  const [text, setText] = useState('')
  const [image, setImage] = useState<string | undefined>()
  const [imageError, setImageError] = useState<string | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const canSend = online && !busy && (text.trim() !== '' || image !== undefined)

  const grow = () => {
    const el = textarea.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`
  }

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSend) return
    const t = text
    const img = image
    setText('')
    setImage(undefined)
    requestAnimationFrame(grow)
    await onSend(t, img)
  }

  const pickImage = async (file: File | undefined) => {
    if (!file) return
    setImageError(null)
    try {
      setImage(await resizeImage(file))
    } catch {
      setImageError('Couldn’t read that photo. Try another one.')
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 bg-gradient-to-t from-neutral-950 from-65% to-transparent">
      <div className="pointer-events-auto mx-auto max-w-lg px-4 pt-6 pb-3">
        {!online && (
          <p className="mb-2 flex items-center gap-2 text-sm text-amber-300">
            <WifiOff size={16} aria-hidden /> Offline. The coach needs internet; the Log tab still works.
          </p>
        )}
        {imageError && <p className="mb-2 text-sm text-rose-400">{imageError}</p>}
        {showPrompts && !image && (
          <div className="-mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
            {Object.values(QUICK_PROMPTS).map((q) => (
              <button
                key={q.label}
                onClick={() => onSend(q.prompt)}
                disabled={busy || !online}
                className="h-9 shrink-0 rounded-full bg-neutral-800/90 px-4 text-sm font-medium text-neutral-200 ring-1 ring-white/10 active:bg-neutral-700 disabled:opacity-40"
              >
                {q.label}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={submit}
          className={`coach-border ${busy ? 'coach-border-live' : 'coach-border-dim'} rounded-[1.75rem] bg-neutral-900 p-1.5 shadow-[0_8px_40px_-12px_rgb(52_211_153/0.45)]`}
        >
          {image && (
            <div className="relative m-1.5 mb-2 inline-block">
              <img src={image} alt="Photo to send" className="h-24 rounded-2xl object-cover" />
              <button
                type="button"
                onClick={() => setImage(undefined)}
                aria-label="Remove photo"
                className="absolute -top-2 -right-2 grid h-8 w-8 place-items-center rounded-full bg-neutral-700 text-white ring-2 ring-neutral-900"
              >
                <X size={16} />
              </button>
            </div>
          )}
          <div className="flex items-end gap-1">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              aria-label="Add a photo"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-lime-300 active:bg-neutral-800"
            >
              <Camera size={22} />
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void pickImage(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <textarea
              ref={textarea}
              value={text}
              rows={1}
              onChange={(e) => {
                setText(e.target.value)
                grow()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) void submit(e)
              }}
              enterKeyHint="send"
              placeholder={image ? 'Add a note (optional)' : 'Describe a meal…'}
              aria-label="Message"
              className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1.5 py-2.5 text-base leading-6 outline-none placeholder:text-neutral-500"
            />
            {busy ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-neutral-100 text-neutral-950"
              >
                <Square size={15} fill="currentColor" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Send"
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-all ${
                  canSend ? 'coach-gradient text-neutral-950 active:scale-90' : 'bg-neutral-800 text-neutral-500'
                }`}
              >
                <ArrowUp size={20} strokeWidth={2.5} />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
