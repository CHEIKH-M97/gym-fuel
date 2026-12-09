import { fmtG, fmtKcal, type Totals } from '../../lib/macros'

// Hues checked for color blindness on this dark background; every part is also labeled below the bar.
const PARTS = [
  { key: 'p', label: 'Protein', kcal: 4, color: 'bg-sky-500' },
  { key: 'c', label: 'Carbs', kcal: 4, color: 'bg-yellow-600' },
  { key: 'f', label: 'Fat', kcal: 9, color: 'bg-pink-600' },
] as const

/** Big calorie number with a bar showing where the calories come from. */
export default function MacroHero({ totals }: { totals: Totals }) {
  return (
    <div>
      <p className="text-4xl font-bold tracking-tight tabular-nums">
        {fmtKcal(totals.kcal)} <span className="text-base font-medium tracking-normal text-neutral-400">kcal</span>
      </p>
      <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        {PARTS.map(({ key, kcal, color }) => (
          <span key={key} className={`${color} transition-[flex-grow] duration-500`} style={{ flexGrow: totals[key] * kcal, flexBasis: 0 }} />
        ))}
      </div>
      <dl className="mt-2.5 grid grid-cols-3">
        {PARTS.map(({ key, label, color }) => (
          <div key={key}>
            <dt className="flex items-center gap-1.5 text-xs text-neutral-400">
              <span className={`h-2 w-2 rounded-full ${color}`} aria-hidden /> {label}
            </dt>
            <dd className="font-semibold tabular-nums">{fmtG(totals[key])} g</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
