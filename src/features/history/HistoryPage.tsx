import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Check, ChevronRight, Dumbbell, Moon } from 'lucide-react'
import { prettyDate } from '../../lib/dates'
import { fmtG, fmtKcal } from '../../lib/macros'
import { useHistory, type DaySummary } from '../../lib/history'
import { useToday } from '../../lib/useToday'
import Page, { Card } from '../../components/Page'
import BarChart, { type Bar } from '../../components/BarChart'

const RANGES = [7, 30] as const
type Range = (typeof RANGES)[number]

const hitProtein = (d: DaySummary) => d.count > 0 && d.totals.p >= d.target.p

/** Short x-axis label: weekday for 7 days, day-of-month every 5th day (ending today) for 30. */
function axisLabel(date: string, index: number, total: number): string {
  if (total <= 7) return prettyDate(date).split(' ')[0]
  return (total - 1 - index) % 5 === 0 ? String(Number(date.slice(8))) : ''
}

export default function HistoryPage() {
  const today = useToday()
  const [range, setRange] = useState<Range>(7)
  const [selected, setSelected] = useState<string | null>(null)
  const history = useHistory(today, range)

  const logged = history?.filter((d) => d.count > 0) ?? []
  const avg = (pick: (d: DaySummary) => number) =>
    logged.length ? logged.reduce((s, d) => s + pick(d), 0) / logged.length : 0
  const hits = logged.filter(hitProtein).length
  const sel = history?.find((d) => d.date === selected) ?? null
  // Day list: from the first logged day in range (skip the empty stretch before you
  // started logging), newest first. Today is always listed.
  const firstLogged = history?.findIndex((d) => d.count > 0) ?? -1
  const listDays = [...(history ?? []).slice(firstLogged >= 0 ? firstLogged : -1)].reverse()

  const toBars = (value: (d: DaySummary) => number, target: (d: DaySummary) => number, unit: string): Bar[] =>
    (history ?? []).map((d, i) => ({
      key: d.date,
      label: axisLabel(d.date, i, history!.length),
      value: value(d),
      target: target(d),
      description: `${prettyDate(d.date)}: ${Math.round(value(d))} ${unit} of ${target(d)} ${unit}`,
    }))

  return (
    <Page title="History">
      {/* Filter row: scopes every chart and number below it */}
      <div role="radiogroup" aria-label="Range" className="mb-4 flex w-fit rounded-full bg-neutral-900 p-1 ring-1 ring-white/5">
        {RANGES.map((r) => (
          <button
            key={r}
            role="radio"
            aria-checked={range === r}
            onClick={() => setRange(r)}
            className={`h-10 rounded-full px-5 text-sm font-semibold ${
              range === r ? 'bg-neutral-100 text-neutral-950' : 'text-neutral-400'
            }`}
          >
            {r} days
          </button>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat label="Avg kcal" value={fmtKcal(avg((d) => d.totals.kcal))} />
        <Stat label="Avg protein" value={`${Math.round(avg((d) => d.totals.p))} g`} />
        <Stat label="Protein hit" value={`${hits}/${logged.length}`} />
      </div>
      <p className="-mt-2 mb-4 text-xs text-neutral-500">Averages over the {logged.length} days with food logged.</p>

      <SelectedDay day={sel} />

      {history && (
        <div className="space-y-4">
          <ChartCard title="Calories" subtitle="kcal per day · line = target">
            <BarChart
              bars={toBars((d) => d.totals.kcal, (d) => d.target.kcal, 'kcal')}
              fill="fill-[#65a30d]"
              fillSelected="fill-lime-400"
              selectedKey={selected}
              onSelect={setSelected}
            />
          </ChartCard>
          <ChartCard title="Protein" subtitle="grams per day · line = target">
            <BarChart
              bars={toBars((d) => d.totals.p, (d) => d.target.p, 'g protein')}
              fill="fill-[#0ea5e9]"
              fillSelected="fill-sky-300"
              selectedKey={selected}
              onSelect={setSelected}
            />
          </ChartCard>
        </div>
      )}

      {/* Table view: every value in the charts, and the way into each day */}
      <h2 className="mt-6 mb-2 text-sm font-semibold tracking-wide text-neutral-400 uppercase">Days</h2>
      <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-neutral-900 ring-1 ring-white/5">
        {listDays.map((d) => (
          <li key={d.date}>
            <Link to={`/history/${d.date}`} className="flex min-h-14 items-center gap-3 px-4 py-2 active:bg-neutral-800">
              <DayTypeIcon type={d.dayType} />
              <span className="min-w-0 flex-1">
                <span className="block">{d.date === today ? 'Today' : prettyDate(d.date)}</span>
                <span className="block text-xs text-neutral-500">{d.dayType === 'training' ? 'Training' : 'Rest'}</span>
              </span>
              {d.count > 0 ? (
                <span className="text-right text-sm tabular-nums">
                  <span className="block">
                    {fmtKcal(d.totals.kcal)} <span className="text-neutral-500">/ {d.target.kcal} kcal</span>
                  </span>
                  <span className="flex items-center justify-end gap-1 text-neutral-400">
                    {hitProtein(d) && <Check size={14} className="text-sky-400" aria-label="Protein target hit" />}
                    {fmtG(d.totals.p)} <span className="text-neutral-500">/ {d.target.p} g P</span>
                  </span>
                </span>
              ) : (
                <span className="text-sm text-neutral-600">Nothing logged</span>
              )}
              <ChevronRight size={18} className="shrink-0 text-neutral-600" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-neutral-900 px-3 py-2.5 ring-1 ring-white/5">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-3 text-xs text-neutral-500">{subtitle}</p>
      {children}
    </Card>
  )
}

function DayTypeIcon({ type }: { type: DaySummary['dayType'] }) {
  const Icon = type === 'training' ? Dumbbell : Moon
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-neutral-800 text-neutral-400">
      <Icon size={16} aria-hidden />
    </span>
  )
}

/** Readout for the tapped bar (both charts share the selection). */
function SelectedDay({ day }: { day: DaySummary | null }) {
  if (!day)
    return <p className="mb-4 text-sm text-neutral-500">Tap a bar to see that day.</p>
  return (
    <Card className="mb-4 flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="font-semibold">
          {prettyDate(day.date)} <span className="font-normal text-neutral-500">· {day.dayType === 'training' ? 'Training' : 'Rest'}</span>
        </div>
        <div className="text-sm text-neutral-300 tabular-nums">
          <strong className="text-neutral-100">{fmtKcal(day.totals.kcal)}</strong> / {day.target.kcal} kcal ·{' '}
          <strong className="text-neutral-100">{fmtG(day.totals.p)}</strong> / {day.target.p} g P
        </div>
      </div>
      <Link
        to={`/history/${day.date}`}
        className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-neutral-800 px-3 text-sm font-semibold active:bg-neutral-700"
      >
        Open <ChevronRight size={16} aria-hidden />
      </Link>
    </Card>
  )
}
