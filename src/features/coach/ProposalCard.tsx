import { useState } from 'react'
import { Check, ChevronRight, Sparkles } from 'lucide-react'
import { MEALS, MEAL_LABELS, type LogProposal, type MealType, type ProposalItem } from '../../db/types'
import { confirmProposal, setProposal, undoProposal } from '../../ai/chat'
import { wasCorrected } from '../../db/dishMemory'
import { kcalOf, fmtG, fmtKcal, type Totals } from '../../lib/macros'
import { prettyDate } from '../../lib/dates'
import MacroLine from '../../components/MacroLine'
import ProposalItemSheet from './ProposalItemSheet'

const itemTotals = (i: ProposalItem): Totals => ({ kcal: kcalOf(i) * i.qty, p: i.p * i.qty, c: i.c * i.qty, f: i.f * i.qty })

function sum(items: ProposalItem[]): Totals {
  return items.reduce(
    (a, i) => {
      const t = itemTotals(i)
      return { kcal: a.kcal + t.kcal, p: a.p + t.p, c: a.c + t.c, f: a.f + t.f }
    },
    { kcal: 0, p: 0, c: 0, f: 0 },
  )
}

interface Props {
  messageId: number
  proposal: LogProposal
  today: string
}

/** The AI's "log this?" card. Editable until confirmed; undoable after. */
export default function ProposalCard({ messageId, proposal, today }: Props) {
  const [editing, setEditing] = useState<number | null>(null)
  const [saveToLibrary, setSaveToLibrary] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = proposal.status === 'pending'
  const corrected = proposal.items.filter(wasCorrected).map((i) => i.name)
  const hasNewItems = proposal.items.some((i) => i.foodId === undefined)
  const when = proposal.date === today ? 'today' : prettyDate(proposal.date)

  const update = (patch: Partial<LogProposal>) => setProposal(messageId, { ...proposal, ...patch })
  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  if (proposal.status === 'dismissed') {
    return (
      <div className="flex items-center justify-between rounded-2xl bg-neutral-900/60 px-4 py-3 text-sm text-neutral-500 ring-1 ring-white/5">
        <span>
          {proposal.replaced ? 'Replaced by a newer card' : 'Discarded'}: {proposal.items.map((i) => i.name).join(', ')}
        </span>
        <button onClick={() => update({ status: 'pending', replaced: undefined })} className="shrink-0 pl-3 font-semibold text-neutral-300">
          {proposal.replaced ? 'Restore' : 'Undo'}
        </button>
      </div>
    )
  }

  return (
    <section
      aria-label={`Log card: ${MEAL_LABELS[proposal.meal]}`}
      className={`rounded-2xl bg-neutral-900 p-4 ring-1 ${pending ? 'ring-lime-400/40' : 'ring-white/5'}`}
    >
      <header className="mb-3 flex items-center gap-2 text-sm">
        {pending ? <Sparkles size={16} className="text-lime-400" aria-hidden /> : <Check size={16} className="text-lime-400" aria-hidden />}
        {pending ? (
          <>
            <span className="text-neutral-400">Log to</span>
            <select
              value={proposal.meal}
              onChange={(e) => update({ meal: e.target.value as MealType })}
              aria-label="Meal"
              className="rounded-lg bg-neutral-800 px-2 py-1 font-semibold text-neutral-100 outline-none"
            >
              {MEALS.map((m) => (
                <option key={m} value={m}>
                  {MEAL_LABELS[m]}
                </option>
              ))}
            </select>
            <span className="text-neutral-400">{when}</span>
          </>
        ) : (
          <span className="font-semibold text-lime-400">
            Logged to {MEAL_LABELS[proposal.meal]} {when}
          </span>
        )}
      </header>

      <ul className="mb-3 divide-y divide-white/5">
        {proposal.items.map((item, i) => {
          const t = itemTotals(item)
          return (
            <li key={i}>
              <button
                onClick={() => pending && setEditing(i)}
                disabled={!pending}
                className="flex w-full items-center gap-3 py-2 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    {item.name}
                    {item.foodId !== undefined && <span className="ml-1.5 text-xs font-normal text-neutral-500">library</span>}
                  </div>
                  <div className="truncate text-sm text-neutral-400">
                    {item.qty} × {item.servingLabel}
                  </div>
                </div>
                <div className="text-right text-sm tabular-nums">
                  <div className="font-semibold">{fmtKcal(t.kcal)} kcal</div>
                  <div className="text-neutral-400">{fmtG(t.p)} g P</div>
                </div>
                {pending && <ChevronRight size={16} className="text-neutral-600" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>

      <MacroLine totals={sum(proposal.items)} />

      {pending && proposal.replaces && (
        <p className="mt-3 text-sm text-amber-300">This replaces the meal you already logged from the earlier card.</p>
      )}
      {corrected.length > 0 && (
        <p className="mt-3 text-sm text-neutral-400">
          {pending ? 'The coach will remember' : 'Remembered'} your numbers for {corrected.join(', ')}.
        </p>
      )}

      {pending ? (
        <>
          {hasNewItems && (
            <label className="mt-3 flex items-center gap-2 text-sm text-neutral-300">
              <input
                type="checkbox"
                checked={saveToLibrary}
                onChange={(e) => setSaveToLibrary(e.target.checked)}
                className="h-5 w-5 accent-lime-400"
              />
              Also save new items to My foods
            </label>
          )}
          <div className="mt-3 flex gap-3">
            <button
              onClick={() => update({ status: 'dismissed' })}
              disabled={busy}
              className="h-11 rounded-xl bg-neutral-800 px-4 text-sm font-semibold text-neutral-300"
            >
              Discard
            </button>
            <button
              onClick={() => act(() => confirmProposal(messageId, proposal, saveToLibrary))}
              disabled={busy || !proposal.items.length}
              className="h-11 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300 disabled:opacity-40"
            >
              {proposal.replaces ? 'Update log' : 'Log it'}
            </button>
          </div>
        </>
      ) : (
        <button
          onClick={() => act(() => undoProposal(messageId, proposal))}
          disabled={busy}
          className="mt-3 h-10 w-full rounded-xl bg-neutral-800 text-sm font-semibold text-neutral-300"
        >
          Undo
        </button>
      )}

      <ProposalItemSheet
        key={editing ?? 'closed'}
        item={editing !== null ? (proposal.items[editing] ?? null) : null}
        onClose={() => setEditing(null)}
        onSave={(item) => {
          update({ items: proposal.items.map((it, i) => (i === editing ? item : it)) })
          setEditing(null)
        }}
        onRemove={() => {
          update({ items: proposal.items.filter((_, i) => i !== editing) })
          setEditing(null)
        }}
      />
    </section>
  )
}
