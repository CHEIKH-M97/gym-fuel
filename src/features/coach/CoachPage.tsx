import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, SquarePen } from 'lucide-react'
import { db } from '../../db/schema'
import { getSetting, setSetting } from '../../db/settings'
import { addUserMessage, clearChat, runAssistant } from '../../ai/chat'
import { AiError, type AiErrorKind } from '../../ai/types'
import { GEMINI_LIGHT_MODEL } from '../../ai/gemini'
import { useOnline } from '../../lib/useOnline'
import { useToday } from '../../lib/useToday'
import Composer from './Composer'
import CoachOrb from './CoachOrb'
import Message from './Message'
import Welcome from './Welcome'

type ChatError = { kind: AiErrorKind; text: string }

export default function CoachPage() {
  const today = useToday()
  const online = useOnline()
  const messages = useLiveQuery(() => db.chat.orderBy('id').toArray())
  const apiKey = useLiveQuery(() => getSetting('geminiApiKey'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ChatError | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  // Keep the newest message in view.
  const count = messages?.length ?? 0
  useEffect(() => {
    if (count) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })
  }, [count, busy, error])

  const run = async () => {
    setError(null)
    setBusy(true)
    const controller = new AbortController()
    abort.current = controller
    try {
      await runAssistant(today, controller.signal)
    } catch (e) {
      if (!(e instanceof AiError && e.kind === 'cancelled'))
        setError(e instanceof AiError ? { kind: e.kind, text: e.message } : { kind: 'other', text: String(e) })
    } finally {
      abort.current = null
      setBusy(false)
    }
  }

  const send = async (text: string, image?: string) => {
    if (busy || (!text.trim() && !image)) return
    await addUserMessage(text, image)
    await run()
  }

  if (messages === undefined || apiKey === undefined) return null
  if (!apiKey.trim()) return <Setup />

  const last = messages.at(-1)
  const unanswered = !busy && last?.role === 'user'

  const empty = messages.length === 0

  return (
    <div className="px-4">
      <div aria-hidden className={`coach-aurora fixed inset-x-0 top-0 -z-10 h-[60vh] ${empty || busy ? '' : 'opacity-60'}`} />
      <div aria-hidden className={`coach-frame ${busy ? 'coach-frame-on' : ''}`} />

      {!empty && (
        <header
          className="sticky top-0 z-10 -mx-4 flex items-center gap-3 border-b border-white/5 bg-neutral-950/70 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 backdrop-blur-xl"
        >
          <CoachOrb size={40} active={busy} />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg leading-tight font-bold">Coach</h1>
            <p className="flex items-center gap-1.5 text-xs text-neutral-400">
              <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-lime-400' : 'bg-amber-400'}`} aria-hidden />
              {busy ? 'Thinking…' : online ? 'Ready when you are' : 'Offline'}
            </p>
          </div>
            <button
              onClick={async () => {
                if (!confirmClear) return setConfirmClear(true)
                abort.current?.abort()
                await clearChat()
                setConfirmClear(false)
                setError(null)
              }}
              onBlur={() => setConfirmClear(false)}
              className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ${
                confirmClear ? 'bg-rose-500 text-white ring-rose-500' : 'bg-white/5 ring-white/10 active:bg-white/10'
              }`}
            >
              {!confirmClear && <SquarePen size={15} aria-hidden />}
              {confirmClear ? 'Tap to clear' : 'New chat'}
            </button>
        </header>
      )}

      {empty && !busy && (
        <Welcome today={today} disabled={!online} onPrompt={(p) => void send(p)} onPhoto={() => fileInput.current?.click()} />
      )}

      <ol className="space-y-6 pt-4">
        {messages.map((m) => (
          <li key={m.id} className={m === last ? 'coach-rise' : ''}>
            <Message
              message={m}
              today={today}
              scanning={busy && m === last}
              onAnswer={m === last && !busy && online ? (answer) => void send(answer) : undefined}
            />
          </li>
        ))}
        {busy && (
          <li aria-live="polite" className="coach-rise flex items-center gap-2.5 text-sm font-semibold">
            <CoachOrb size={24} active />
            <span className="coach-shimmer">{last?.image ? 'Looking at your photo…' : 'Thinking…'}</span>
          </li>
        )}
        {unanswered && (
          <li role="alert" className="rounded-3xl bg-rose-500/10 p-4 text-sm ring-1 ring-rose-500/30">
            <div className="flex gap-2">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-400" aria-hidden />
              <p className="text-rose-200">{error?.text ?? 'This message didn’t get a reply.'}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={run}
                disabled={!online}
                className="h-10 rounded-xl bg-neutral-100 px-4 font-semibold text-neutral-950 disabled:opacity-40"
              >
                Retry
              </button>
              {(error?.kind === 'auth' || error?.kind === 'model') && (
                <Link to="/settings?section=ai" className="grid h-10 place-items-center rounded-xl bg-neutral-800 px-4 font-semibold">
                  Open Settings
                </Link>
              )}
              {(error?.kind === 'server' || error?.kind === 'rate-limit') && error.text.includes(GEMINI_LIGHT_MODEL) && (
                <button
                  onClick={async () => {
                    await setSetting('geminiModel', GEMINI_LIGHT_MODEL)
                    await run()
                  }}
                  disabled={!online}
                  className="h-10 rounded-xl bg-neutral-800 px-4 font-semibold disabled:opacity-40"
                >
                  Use lighter model
                </button>
              )}
            </div>
          </li>
        )}
      </ol>

      {/* Room for the fixed composer. */}
      <div className={empty ? 'h-14' : 'h-44'} aria-hidden />
      <Composer
        busy={busy}
        online={online}
        showPrompts={!empty}
        fileInput={fileInput}
        onSend={send}
        onStop={() => abort.current?.abort()}
      />
    </div>
  )
}

function Setup() {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-center">
      <div aria-hidden className="coach-aurora fixed inset-x-0 top-0 -z-10 h-[60vh]" />
      <CoachOrb size={92} big />
      <h1 className="mt-5 text-3xl font-bold tracking-tight">
        Meet your <span className="coach-text">coach</span>
      </h1>
      <p className="mx-auto mt-2 max-w-xs text-neutral-400">Snap a meal or just say what you ate, and it works out the macros for you.</p>
      <div className="coach-border coach-border-dim mt-7 rounded-3xl bg-neutral-900 p-5 text-left">
        <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm text-neutral-300">
          <li>
            Get a free Gemini key at{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-medium text-lime-400">
              aistudio.google.com/apikey
            </a>
          </li>
          <li>Paste it in Settings → AI coach. It stays on this phone.</li>
        </ol>
        <Link
          to="/settings?section=ai"
          className="coach-gradient grid h-12 place-items-center rounded-2xl font-semibold text-neutral-950 active:opacity-90"
        >
          Open Settings
        </Link>
      </div>
    </div>
  )
}
