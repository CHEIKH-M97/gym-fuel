import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Bottom sheet modal, sized for one-handed use on a phone. */
export default function Sheet({ open, onClose, title, children }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-neutral-900 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] ring-1 ring-white/10"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-700" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg leading-tight font-semibold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="-m-2 rounded-full p-2 text-neutral-400">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
