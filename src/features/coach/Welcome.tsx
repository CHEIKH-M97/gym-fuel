import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, ListChecks, Moon, Utensils } from 'lucide-react'
import { db } from '../../db/schema'
import { useSetting } from '../../db/settings'
import { useDayType } from '../../db/days'
import { tunisHour } from '../../lib/dates'
import { sumEntries } from '../../lib/macros'
import CoachOrb from './CoachOrb'
import { QUICK_PROMPTS } from './prompts'

interface Props {
  today: string
  disabled: boolean
  onPrompt: (prompt: string) => void
  onPhoto: () => void
}

/** First screen of an empty chat: greeting, where today stands, and four ways to start. */
export default function Welcome({ today, disabled, onPrompt, onPhoto }: Props) {
  const entries = useLiveQuery(() => db.entries.where('date').equals(today).toArray(), [today])
  const target = useSetting('targets')[useDayType(today)]
  const eaten = sumEntries(entries ?? [])
  const kcal = Math.round(target.kcal - eaten.kcal)
  const protein = Math.round(target.p - eaten.p)
  const hour = tunisHour()
  const greeting = hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="pt-[calc(env(safe-area-inset-top)+2rem)] text-center">
      <CoachOrb size={104} big />
      <h1 className="mt-5 text-3xl leading-tight font-bold tracking-tight">
        {greeting}
        <span className="coach-text block pb-1">What did you eat?</span>
      </h1>

      <div className="mt-4 flex justify-center gap-2 text-sm">
        <Stat value={String(Math.abs(kcal))} label={kcal >= 0 ? 'kcal left' : 'kcal over'} />
        {protein > 0 ? <Stat value={`${protein} g`} label="protein to go" /> : <Stat value="✓" label="protein hit" />}
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 text-left">
        <Action icon={<Camera size={20} />} title="Snap a meal" hint="I’ll estimate the macros" onClick={onPhoto} delay={0} />
        <Action icon={<Utensils size={20} />} title="What to eat?" hint="Ideas that fit today" onClick={() => onPrompt(QUICK_PROMPTS.eat.prompt)} disabled={disabled} delay={60} />
        <Action icon={<ListChecks size={20} />} title={QUICK_PROMPTS.plan.label} hint="Meals to hit your targets" onClick={() => onPrompt(QUICK_PROMPTS.plan.prompt)} disabled={disabled} delay={120} />
        <Action icon={<Moon size={20} />} title={QUICK_PROMPTS.summary.label} hint="How did you do?" onClick={() => onPrompt(QUICK_PROMPTS.summary.prompt)} disabled={disabled} delay={180} />
      </div>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <span className="rounded-full bg-white/5 px-3.5 py-1.5 text-neutral-400 ring-1 ring-white/10">
      <b className="font-semibold text-neutral-50 tabular-nums">{value}</b> {label}
    </span>
  )
}

interface ActionProps {
  icon: ReactNode
  title: string
  hint: string
  onClick: () => void
  disabled?: boolean
  delay: number
}

function Action({ icon, title, hint, onClick, disabled, delay }: ActionProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{ animationDelay: `${delay}ms` }}
      className="coach-border coach-border-dim coach-rise flex flex-col items-start rounded-3xl bg-gradient-to-b from-neutral-800/80 to-neutral-900 p-4 text-left transition-transform active:scale-[0.97] disabled:opacity-40"
    >
      <span className="coach-gradient mb-3 grid h-10 w-10 place-items-center rounded-2xl text-neutral-950">{icon}</span>
      <span className="block leading-tight font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs text-neutral-400">{hint}</span>
    </button>
  )
}
