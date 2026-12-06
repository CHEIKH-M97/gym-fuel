import type { ToastState } from '../lib/useToast'

export default function Toast({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  if (!toast) return null
  return (
    <div
      role="status"
      key={toast.id}
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-neutral-100 py-2 pr-2 pl-4 text-neutral-950 shadow-lg"
    >
      <p className="min-w-0 flex-1 text-sm font-medium">{toast.message}</p>
      {toast.undo && (
        <button
          onClick={async () => {
            onDismiss()
            await toast.undo?.()
          }}
          className="h-10 rounded-xl px-3 text-sm font-bold text-lime-700 active:bg-neutral-200"
        >
          Undo
        </button>
      )}
    </div>
  )
}
