import { Dumbbell, Moon } from 'lucide-react'
import type { DayType } from '../../db/types'

const OPTIONS: { value: DayType; label: string; Icon: typeof Dumbbell }[] = [
  { value: 'training', label: 'Training', Icon: Dumbbell },
  { value: 'rest', label: 'Rest', Icon: Moon },
]

export default function DayTypeToggle({ value, onChange }: { value: DayType; onChange: (t: DayType) => void }) {
  return (
    <div role="radiogroup" aria-label="Day type" className="flex rounded-full bg-neutral-900 p-1 ring-1 ring-white/5">
      {OPTIONS.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors ${
            value === v ? 'bg-neutral-100 text-neutral-950' : 'text-neutral-400'
          }`}
        >
          <Icon size={16} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  )
}
