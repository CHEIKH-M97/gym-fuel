import { fmtG, fmtKcal, type Totals } from '../lib/macros'

/** One-line macro summary: "312 kcal · 24 P · 10 C · 18 F". */
export default function MacroLine({ totals }: { totals: Totals }) {
  return (
    <div className="grid grid-cols-4 rounded-xl bg-neutral-800/60 py-2 text-center text-sm">
      <Cell value={fmtKcal(totals.kcal)} label="kcal" color="text-lime-400" />
      <Cell value={fmtG(totals.p)} label="protein" color="text-sky-400" />
      <Cell value={fmtG(totals.c)} label="carbs" color="text-amber-400" />
      <Cell value={fmtG(totals.f)} label="fat" color="text-rose-400" />
    </div>
  )
}

function Cell({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div>
      <div className={`font-semibold ${color}`}>{value}</div>
      <div className="text-xs text-neutral-500">{label}</div>
    </div>
  )
}
