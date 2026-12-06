import { Flame } from 'lucide-react'
import type { Streak } from '../../lib/streak'

/** Protein streak. The flame lights up once today's protein target is hit. */
export default function StreakBadge({ streak }: { streak: Streak }) {
  const label = `${streak.days}-day protein streak${streak.todayHit ? '' : ', hit your protein today to extend it'}`
  return (
    <span
      aria-label={label}
      title={label}
      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${
        streak.todayHit ? 'bg-orange-500/15 text-orange-300 ring-orange-400/30' : 'bg-neutral-900 text-neutral-400 ring-white/10'
      }`}
    >
      <Flame size={16} className={streak.todayHit ? 'fill-orange-400 text-orange-400' : ''} aria-hidden />
      {streak.days} {streak.days === 1 ? 'day' : 'days'}
    </span>
  )
}
