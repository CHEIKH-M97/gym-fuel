import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Eye, EyeOff, ExternalLink, X } from 'lucide-react'
import { getSetting, setSetting, useSetting } from '../../db/settings'
import { forgetDish } from '../../db/dishMemory'
import { fmtKcal, kcalOf } from '../../lib/macros'
import { AiError, getProvider } from '../../ai'
import { GEMINI_DEFAULT_MODEL, GEMINI_MODEL_SUGGESTIONS } from '../../ai/gemini'
import { Card } from '../../components/Page'

type Status = { kind: 'ok' | 'error' | 'busy'; text: string } | null

export default function AiCard() {
  const stored = useLiveQuery(async () => ({ key: await getSetting('geminiApiKey'), model: await getSetting('geminiModel') }))
  return stored ? <AiForm initialKey={stored.key} initialModel={stored.model} /> : null
}

function AiForm({ initialKey, initialModel }: { initialKey: string; initialModel: string }) {
  const [key, setKey] = useState(initialKey)
  const [model, setModel] = useState(initialModel)
  const [show, setShow] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const dirty = key.trim() !== initialKey || model.trim() !== initialModel

  const save = async () => {
    await setSetting('geminiApiKey', key.trim())
    await setSetting('geminiModel', model.trim())
    setKey(key.trim())
    setModel(model.trim())
  }

  const saveAndTest = async () => {
    await save()
    if (!key.trim()) return setStatus({ kind: 'ok', text: 'Key removed. The coach is off.' })
    setStatus({ kind: 'busy', text: 'Testing…' })
    try {
      const provider = await getProvider()
      await provider.ping()
      setStatus({ kind: 'ok', text: `Saved. Connected to ${provider.model} ✓` })
    } catch (e) {
      const text = e instanceof AiError ? e.message : String(e)
      // A 5xx comes after Google has accepted the key.
      setStatus({ kind: 'error', text: e instanceof AiError && e.kind === 'server' ? `Key accepted ✓ but ${text}` : text })
    }
  }

  return (
    <Card>
      <h2 id="ai" className="mb-1 scroll-mt-4 font-semibold">
        AI coach (Gemini)
      </h2>
      <p className="mb-4 text-sm text-neutral-400">
        Your key is stored only on this phone and sent only to Google’s Gemini API. Coach messages include today’s log,
        the last 7 days, your food library and the dishes you corrected; nothing else leaves the phone.
      </p>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">API key</span>
          <div className="flex gap-2">
            <input
              type={show ? 'text' : 'password'}
              value={key}
              onChange={(e) => {
                setKey(e.target.value)
                setStatus(null)
              }}
              placeholder="Paste your key"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="h-11 min-w-0 flex-1 rounded-lg bg-neutral-800 px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-lime-400"
            />
            <button
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide key' : 'Show key'}
              className="grid h-11 w-11 place-items-center rounded-lg bg-neutral-800 text-neutral-300"
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">Model (empty = {GEMINI_DEFAULT_MODEL})</span>
          <input
            value={model}
            onChange={(e) => {
              setModel(e.target.value)
              setStatus(null)
            }}
            list="gemini-models"
            placeholder={GEMINI_DEFAULT_MODEL}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 w-full rounded-lg bg-neutral-800 px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-lime-400"
          />
          <datalist id="gemini-models">
            {GEMINI_MODEL_SUGGESTIONS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <button
          onClick={saveAndTest}
          disabled={status?.kind === 'busy' || (!dirty && !key.trim())}
          className="h-11 w-full rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300 disabled:opacity-40"
        >
          {dirty ? 'Save and test' : 'Test connection'}
        </button>
        {status && (
          <p
            role="status"
            className={`text-sm ${status.kind === 'error' ? 'text-rose-400' : status.kind === 'ok' ? 'text-lime-400' : 'text-neutral-400'}`}
          >
            {status.text}
          </p>
        )}
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium text-lime-400"
        >
          Get a free key in Google AI Studio <ExternalLink size={14} aria-hidden />
        </a>
        <Memory />
      </div>
    </Card>
  )
}

/** Dishes the user corrected on a log card. The coach uses these numbers first. */
function Memory() {
  const memory = useSetting('dishMemory')
  if (!memory.length) return null
  return (
    <details className="border-t border-white/5 pt-3">
      <summary className="min-h-8 cursor-pointer text-sm font-medium">What the coach remembers · {memory.length}</summary>
      <ul className="mt-1 divide-y divide-white/5">
        {memory.map((m) => (
          <li key={m.name} className="flex items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block truncate">{m.name}</span>
              <span className="block truncate text-xs text-neutral-500">
                {m.servingLabel} · {fmtKcal(kcalOf(m))} kcal · {m.p} P · {m.c} C · {m.f} F
              </span>
            </span>
            <button
              onClick={() => forgetDish(m.name)}
              aria-label={`Forget ${m.name}`}
              className="grid h-11 w-11 shrink-0 place-items-center text-neutral-500"
            >
              <X size={18} />
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}
