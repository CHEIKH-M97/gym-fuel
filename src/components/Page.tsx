import type { ReactNode } from 'react'

export default function Page({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-neutral-900 p-4 ring-1 ring-white/5 ${className}`}>{children}</section>
}

export function ComingSoon({ what }: { what: string }) {
  return (
    <Card>
      <p className="text-neutral-400">{what}</p>
    </Card>
  )
}
