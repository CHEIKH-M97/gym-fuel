import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronLeft } from 'lucide-react'

interface PageProps {
  title: string
  action?: ReactNode
  /** Optional back link shown above the title. */
  back?: { to: string; label: string }
  children: ReactNode
}

export default function Page({ title, action, back, children }: PageProps) {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
      {back && (
        <Link to={back.to} className="-ml-1 mb-1 inline-flex h-9 items-center gap-0.5 text-sm font-medium text-lime-400">
          <ChevronLeft size={18} aria-hidden /> {back.label}
        </Link>
      )}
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
