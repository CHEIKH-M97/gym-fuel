import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting, setSetting } from '../../db/settings'
import {
  REMINDER_LABELS,
  inQuietHours,
  isPaused,
  nextGymDay,
  normalizeConfig,
  planForDate,
  splitFor,
  type PushConfig,
} from '../../push/schedule.ts'
import { addDays, prettyDate } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import Page, { Card } from '../../components/Page'
import ConnectionCard from './ConnectionCard'
import Switch from '../../components/Switch'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// Monday first, like a gym week.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export default function RemindersPage() {
  const cfg = useLiveQuery(() => getSetting('pushConfig'))
  return (
    <Page title="Reminders" back={{ to: '/settings', label: 'Settings' }}>
      <div className="space-y-4">
        <ConnectionCard />
        {cfg && <Schedule cfg={cfg} />}
      </div>
    </Page>
  )
}

function Schedule({ cfg }: { cfg: PushConfig }) {
  const today = useToday()
  const update = (patch: Partial<PushConfig>) => setSetting('pushConfig', normalizeConfig({ ...cfg, ...patch }))
  const gym = (patch: Partial<PushConfig['gym']>) => update({ gym: { ...cfg.gym, ...patch } })
  const rem = <K extends keyof PushConfig['reminders']>(key: K, patch: Partial<PushConfig['reminders'][K]>) =>
    update({ reminders: { ...cfg.reminders, [key]: { ...cfg.reminders[key], ...patch } } })

  return (
    <>
      <TodayPreview cfg={cfg} today={today} />
      <GymCard cfg={cfg} today={today} gym={gym} />

      <Card>
        <h2 className="mb-1 font-semibold">Reminders</h2>
        <p className="mb-3 text-sm text-neutral-400">Your phone fills in the numbers (kcal left, protein to go) when each one arrives.</p>
        <ul className="divide-y divide-white/5">
          <TimedRow label={REMINDER_LABELS.morning} hint="Gym or rest day, today’s targets" slot={cfg.reminders.morning} onChange={(p) => rem('morning', p)} />
          <TimedRow label={REMINDER_LABELS.breakfast} hint="Skipped if breakfast is logged" slot={cfg.reminders.breakfast} onChange={(p) => rem('breakfast', p)} />
          <TimedRow label={REMINDER_LABELS.lunch} hint="Skipped if lunch is logged" slot={cfg.reminders.lunch} onChange={(p) => rem('lunch', p)} />
          <TimedRow label={REMINDER_LABELS.logCheck} hint="Only if nothing logged since breakfast" slot={cfg.reminders.logCheck} onChange={(p) => rem('logCheck', p)} />
          <GymRow label={REMINDER_LABELS.preGym} hint={`${cfg.gym.preMin} min before gym · skipped if logged`} enabled={cfg.reminders.preGym.enabled} gymOn={cfg.gym.enabled} onChange={(enabled) => rem('preGym', { enabled })} />
          <GymRow label={REMINDER_LABELS.leave} hint={`${cfg.gym.leaveMin} min before gym, with today’s split`} enabled={cfg.reminders.leave.enabled} gymOn={cfg.gym.enabled} onChange={(enabled) => rem('leave', { enabled })} />
          <GymRow label={REMINDER_LABELS.postGym} hint={`When the session ends (${cfg.gym.sessionMin} min) · protein to go`} enabled={cfg.reminders.postGym.enabled} gymOn={cfg.gym.enabled} onChange={(enabled) => rem('postGym', { enabled })} />
          <TimedRow label={REMINDER_LABELS.dinner} hint="Skipped if dinner is logged" slot={cfg.reminders.dinner} onChange={(p) => rem('dinner', p)} />
          <TimedRow label={REMINDER_LABELS.protein} hint="Only if the protein target isn’t hit" slot={cfg.reminders.protein} onChange={(p) => rem('protein', p)} />
          <TimedRow label={REMINDER_LABELS.dayCheck} hint="Totals vs targets" slot={cfg.reminders.dayCheck} onChange={(p) => rem('dayCheck', p)} />
          <TimedRow
            label={REMINDER_LABELS.backup}
            hint="Days since your last backup + week recap"
            slot={cfg.reminders.backup}
            onChange={(p) => rem('backup', p)}
            extra={
              <select
                value={cfg.reminders.backup.weekday}
                onChange={(e) => rem('backup', { weekday: Number(e.target.value) })}
                aria-label="Backup reminder day"
                className="h-10 rounded-lg bg-neutral-800 px-2 text-sm"
              >
                {WEEK_ORDER.map((d) => (
                  <option key={d} value={d}>
                    {WEEKDAYS[d]}
                  </option>
                ))}
              </select>
            }
          />
        </ul>
      </Card>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Skip reminders you don’t need</h2>
            <p className="mt-1 text-sm text-neutral-400">
              Shares <b className="text-neutral-200">only checkmarks</b> for today with your Worker: which meals have something logged and
              whether you hit protein. Never foods or amounts.
            </p>
          </div>
          <Switch checked={cfg.smartSkip} onChange={(smartSkip) => update({ smartSkip })} label="Skip reminders you don’t need" />
        </div>
        {!cfg.smartSkip && <p className="mt-2 text-sm text-neutral-500">Off: every reminder is sent; the phone still rewrites the text.</p>}
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Quiet hours</h2>
          <Switch checked={cfg.quiet.enabled} onChange={(enabled) => update({ quiet: { ...cfg.quiet, enabled } })} label="Quiet hours" />
        </div>
        {cfg.quiet.enabled && (
          <div className="mt-3 flex items-center gap-2 text-sm text-neutral-400">
            From <TimeInput value={cfg.quiet.start} onChange={(start) => update({ quiet: { ...cfg.quiet, start } })} label="Quiet hours start" />
            to <TimeInput value={cfg.quiet.end} onChange={(end) => update({ quiet: { ...cfg.quiet, end } })} label="Quiet hours end" />
          </div>
        )}
        <h2 className="mt-5 mb-2 font-semibold">Pause</h2>
        {isPaused(cfg, today) ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-amber-300">
              Paused until {cfg.pausedUntil === today ? 'tonight' : prettyDate(cfg.pausedUntil)} (inclusive).
            </p>
            <button onClick={() => update({ pausedUntil: '' })} className="h-10 rounded-xl bg-neutral-100 px-4 text-sm font-semibold text-neutral-950">
              Resume
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => update({ pausedUntil: today })} className="h-10 rounded-xl bg-neutral-800 px-4 text-sm font-semibold">
              Pause today
            </button>
            <label className="flex items-center gap-2 text-sm text-neutral-400">
              or until
              <input
                type="date"
                min={addDays(today, 1)}
                onChange={(e) => e.target.value && update({ pausedUntil: e.target.value })}
                aria-label="Pause until"
                className="h-10 rounded-lg bg-neutral-800 px-2 text-base text-neutral-100"
              />
            </label>
          </div>
        )}
      </Card>
    </>
  )
}

function TodayPreview({ cfg, today }: { cfg: PushConfig; today: string }) {
  const plan = planForDate(cfg, today)
  const split = splitFor(cfg.gym, today)
  const paused = isPaused(cfg, today)
  return (
    <Card>
      <h2 className="mb-1 font-semibold">
        Today · {prettyDate(today)} · {split ? `${split} day` : cfg.gym.enabled ? 'Rest day' : 'No gym schedule'}
      </h2>
      {paused ? (
        <p className="text-sm text-amber-300">Paused: no reminders today.</p>
      ) : plan.length ? (
        <ul className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {plan.map((p) => (
            <li key={p.id} className="contents">
              <span className="text-neutral-400 tabular-nums">{p.time}</span>
              <span className={inQuietHours(cfg, p.time) ? 'text-neutral-600 line-through' : ''}>{REMINDER_LABELS[p.id]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-400">No reminders today.</p>
      )}
    </Card>
  )
}

function GymCard({ cfg, today, gym }: { cfg: PushConfig; today: string; gym: (p: Partial<PushConfig['gym']>) => void }) {
  const g = cfg.gym
  const [splitsText, setSplitsText] = useState(g.splits.join(', '))
  const next = nextGymDay(g, today)
  const nextSplit = next ? splitFor(g, next) : null
  const toggleDay = (d: number) => gym({ days: g.days.includes(d) ? g.days.filter((x) => x !== d) : [...g.days, d] })

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Gym schedule</h2>
          <p className="mt-1 text-sm text-neutral-400">Gym days are training days on Today (you can still switch by hand).</p>
        </div>
        <Switch checked={g.enabled} onChange={(enabled) => gym({ enabled })} label="Gym schedule" />
      </div>
      {g.enabled && (
        <div className="mt-4 space-y-4">
          <div role="group" aria-label="Gym days" className="grid grid-cols-7 gap-1.5">
            {WEEK_ORDER.map((d) => (
              <button
                key={d}
                aria-pressed={g.days.includes(d)}
                onClick={() => toggleDay(d)}
                className={`h-10 rounded-lg text-sm font-medium ${g.days.includes(d) ? 'bg-lime-400 text-neutral-950' : 'bg-neutral-800 text-neutral-400'}`}
              >
                {WEEKDAYS[d].slice(0, 2)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Session starts">
              <TimeInput value={g.time} onChange={(time) => gym({ time })} label="Session start time" />
            </Field>
            <Field label="Session length (min)">
              <NumberInput value={g.sessionMin} onChange={(sessionMin) => gym({ sessionMin })} label="Session length in minutes" />
            </Field>
            <Field label="Pre-gym meal (min before)">
              <NumberInput value={g.preMin} onChange={(preMin) => gym({ preMin })} label="Pre-gym reminder, minutes before" />
            </Field>
            <Field label="Time to go (min before)">
              <NumberInput value={g.leaveMin} onChange={(leaveMin) => gym({ leaveMin })} label="Time to go reminder, minutes before" />
            </Field>
          </div>
          <Field label="Split rotation (comma separated)">
            <input
              value={splitsText}
              onChange={(e) => setSplitsText(e.target.value)}
              onBlur={() => {
                const splits = splitsText.split(',').map((s) => s.trim()).filter(Boolean)
                if (splits.length) gym({ splits, anchorIndex: 0, anchorDate: today })
                setSplitsText((splits.length ? splits : g.splits).join(', '))
              }}
              aria-label="Split rotation"
              className="h-11 w-full rounded-lg bg-neutral-800 px-3 text-base outline-none focus:ring-2 focus:ring-lime-400"
            />
          </Field>
          {next && nextSplit && (
            <Field label={next === today ? 'Today’s session' : `Next session (${prettyDate(next)})`}>
              <select
                value={g.splits.indexOf(nextSplit)}
                onChange={(e) => gym({ anchorDate: next, anchorIndex: Number(e.target.value) })}
                aria-label="Next session split"
                className="h-11 w-full rounded-lg bg-neutral-800 px-3 text-base"
              >
                {g.splits.map((s, i) => (
                  <option key={s + i} value={i}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-neutral-500">Skipped a session? Set what you’ll do next and the rotation follows.</span>
            </Field>
          )}
          {!g.days.length && <p className="text-sm text-amber-300">Pick at least one gym day.</p>}
        </div>
      )}
    </Card>
  )
}

function TimedRow({
  label,
  hint,
  slot,
  onChange,
  extra,
}: {
  label: string
  hint: string
  slot: { enabled: boolean; time: string }
  onChange: (p: { enabled?: boolean; time?: string }) => void
  extra?: ReactNode
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className={`font-medium ${slot.enabled ? '' : 'text-neutral-500'}`}>{label}</div>
        <div className="text-xs text-neutral-500">{hint}</div>
      </div>
      {extra}
      <TimeInput value={slot.time} onChange={(time) => onChange({ time })} label={`${label} time`} disabled={!slot.enabled} />
      <Switch checked={slot.enabled} onChange={(enabled) => onChange({ enabled })} label={label} />
    </li>
  )
}

function GymRow({ label, hint, enabled, gymOn, onChange }: { label: string; hint: string; enabled: boolean; gymOn: boolean; onChange: (v: boolean) => void }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className={`font-medium ${enabled && gymOn ? '' : 'text-neutral-500'}`}>{label}</div>
        <div className="text-xs text-neutral-500">{gymOn ? hint : 'Needs the gym schedule'}</div>
      </div>
      <Switch checked={enabled} onChange={onChange} label={label} />
    </li>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="mb-1 block text-xs text-neutral-500">{label}</span>
      {children}
    </div>
  )
}

function TimeInput({ value, onChange, label, disabled }: { value: string; onChange: (v: string) => void; label: string; disabled?: boolean }) {
  return (
    <input
      type="time"
      value={value}
      disabled={disabled}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      aria-label={label}
      className="h-10 w-[5.5rem] shrink-0 rounded-lg bg-neutral-800 px-2 text-center text-base tabular-nums text-neutral-100 disabled:opacity-40"
    />
  )
}

function NumberInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [text, setText] = useState(String(value))
  return (
    <input
      inputMode="numeric"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const n = Math.round(Number(text))
        if (Number.isFinite(n) && n > 0) onChange(n)
        else setText(String(value))
      }}
      onFocus={(e) => e.target.select()}
      aria-label={label}
      className="h-11 w-full rounded-lg bg-neutral-800 px-3 text-base tabular-nums outline-none focus:ring-2 focus:ring-lime-400"
    />
  )
}
