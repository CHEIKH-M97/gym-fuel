import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { SETTING_DEFAULTS, getSetting, setSetting } from '../../db/settings'
import type { DayType, Target, Targets } from '../../db/types'
import { kcalOf } from '../../lib/macros'
import { parseNum } from '../../lib/parse'
import { Card } from '../../components/Page'

const FIELDS: { key: keyof Target; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'p', label: 'Protein', unit: 'g' },
  { key: 'c', label: 'Carbs', unit: 'g' },
  { key: 'f', label: 'Fat', unit: 'g' },
]

type Draft = Record<DayType, Record<keyof Target, string>>

const toDraft = (t: Targets): Draft => ({
  training: { kcal: String(t.training.kcal), p: String(t.training.p), c: String(t.training.c), f: String(t.training.f) },
  rest: { kcal: String(t.rest.kcal), p: String(t.rest.p), c: String(t.rest.c), f: String(t.rest.f) },
})

export default function TargetsCard() {
  // Wait for the stored value so the form starts from it, not from the defaults.
  const targets = useLiveQuery(() => getSetting('targets'))
  return targets ? <TargetsForm targets={targets} /> : null
}

function TargetsForm({ targets }: { targets: Targets }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(targets))
  const [saved, setSaved] = useState(false)

  const parsed = (dt: DayType): Target | null => {
    const out = {} as Target
    for (const { key } of FIELDS) {
      const n = parseNum(draft[dt][key])
      if (!Number.isFinite(n) || n < 0) return null
      out[key] = n
    }
    return out
  }
  const training = parsed('training')
  const rest = parsed('rest')
  const valid = training !== null && rest !== null
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(targets))

  const save = async () => {
    if (!training || !rest) return
    await setSetting('targets', { training, rest })
    setSaved(true)
  }

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Daily targets</h2>
      <p className="mb-4 text-sm text-neutral-400">Calories are their own target. The hint shows what the macros add up to.</p>
      <div className="space-y-5">
        {(['training', 'rest'] as const).map((dt) => {
          const t = dt === 'training' ? training : rest
          const macroKcal = t ? Math.round(kcalOf({ p: t.p, c: t.c, f: t.f })) : null
          return (
            <fieldset key={dt}>
              <legend className="mb-2 text-sm font-semibold text-neutral-300">
                {dt === 'training' ? 'Training day' : 'Rest day'}
              </legend>
              <div className="grid grid-cols-4 gap-2">
                {FIELDS.map(({ key, label, unit }) => (
                  <label key={key} className="block">
                    <span className="mb-1 block text-xs text-neutral-500">{label}</span>
                    <input
                      inputMode="decimal"
                      value={draft[dt][key]}
                      onChange={(e) => {
                        setSaved(false)
                        setDraft((d) => ({ ...d, [dt]: { ...d[dt], [key]: e.target.value } }))
                      }}
                      onFocus={(e) => e.target.select()}
                      aria-label={`${dt} ${label} (${unit})`}
                      className="h-11 w-full rounded-lg bg-neutral-800 px-2 text-center font-semibold tabular-nums outline-none focus:ring-2 focus:ring-lime-400"
                    />
                  </label>
                ))}
              </div>
              {macroKcal !== null && (
                <p className="mt-1.5 text-xs text-neutral-500">
                  4·P + 4·C + 9·F = {macroKcal} kcal
                  {t && Math.abs(macroKcal - t.kcal) > 50 && (
                    <span className="text-amber-400"> ({macroKcal > t.kcal ? '+' : ''}{macroKcal - t.kcal} vs target)</span>
                  )}
                </p>
              )}
            </fieldset>
          )
        })}
      </div>
      <div className="mt-5 flex gap-3">
        <button
          onClick={() => {
            setSaved(false)
            setDraft(toDraft(SETTING_DEFAULTS.targets))
          }}
          className="h-12 rounded-xl bg-neutral-800 px-4 text-sm font-medium text-neutral-300"
        >
          Reset to defaults
        </button>
        <button
          onClick={save}
          disabled={!valid || !dirty}
          className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950 disabled:bg-neutral-800 disabled:text-neutral-500"
        >
          {saved && !dirty ? 'Saved ✓' : 'Save targets'}
        </button>
      </div>
    </Card>
  )
}
