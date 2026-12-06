import { useCallback, useEffect, useState } from 'react'

export interface ToastState {
  id: number
  message: string
  /** Optional "Undo" action. */
  undo?: () => void | Promise<void>
}

/** A single short-lived message (4 s), e.g. "Added Egg × 3 · Undo". */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const show = useCallback((message: string, undo?: ToastState['undo']) => {
    setToast({ id: Date.now(), message, undo })
  }, [])
  const dismiss = useCallback(() => setToast(null), [])

  return { toast, show, dismiss }
}
