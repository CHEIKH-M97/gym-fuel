import { Check } from 'lucide-react'
import type { Target } from '../../db/types'
import { fmtG, fmtKcal, type Totals } from '../../lib/macros'
import { Card } from '../../components/Page'
import Ring from '../../components/Ring'

/** Calories ring with "left to eat", plus protein / carbs / fat bars. */
export default function ProgressCard({ totals, target }: { totals: Totals; target: Target }) {
  const kcalLeft = target.kcal - totals.kcal
  const over = kcalLeft < 0

  return (
    <Card>
      <div className="flex items-center gap-5">
        <Ring value={totals.kcal} max={target.kcal} color={over ? 'stroke-amber-400' : 'stroke-lime-400'}>
          <span className={`text-3xl font-bold tabular-nums ${over ? 'text-amber-400' : ''}`}>
            {fmtKcal(Math.abs(kcalLeft))}
          </span>
          <span className="text-xs text-neutral-400">{over ? 'kcal over' : 'kcal left'}</span>
        </Ring>
        <dl className="min-w-0 flex-1 space-y-3">
          <div>
            <dt className="text-xs text-neutral-500 uppercase">Eaten</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {fmtKcal(totals.kcal)} <span className="text-sm font-normal text-neutral-400">kcal</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500 uppercase">Target</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {target.kcal} <span className="text-sm font-normal text-neutral-400">kcal</span>
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 space-y-4">
        <MacroBar label="Protein" eaten={totals.p} goal={target.p} bar="bg-sky-400" isMinimum />
        <MacroBar label="Carbs" eaten={totals.c} goal={target.c} bar="bg-amber-400" />
        <MacroBar label="Fat" eaten={totals.f} goal={target.f} bar="bg-rose-400" />
      </div>
    </Card>
  )
}

interface BarProps {
  label: string
  eaten: number
  goal: number
  bar: string
  /** Protein is a minimum: going over is a success, not a warning. */
  isMinimum?: boolean
}

function MacroBar({ label, eaten, goal, bar, isMinimum }: BarProps) {
  const left = goal - eaten
  const pct = goal > 0 ? Math.min(100, (eaten / goal) * 100) : 0
  let status
  if (left > 0) status = <span className="text-neutral-300">{fmtG(left)} g left</span>
  else if (isMinimum)
    status = (
      <span className="flex items-center gap-1 text-sky-300">
        <Check size={14} aria-hidden /> Target hit
      </span>
    )
  else status = <span className="text-amber-400">+{fmtG(-left)} g over</span>

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
        <span>
          <span className="font-medium">{label}</span>{' '}
          <span className="text-neutral-500 tabular-nums">
            {fmtG(eaten)} / {goal} g
          </span>
        </span>
        {status}
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-neutral-800">
        <div className={`h-full rounded-full ${bar} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
