import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, ArrowUp, Camera, Square, WifiOff, X } from 'lucide-react'
import { db } from '../../db/schema'
import { getSetting, setSetting } from '../../db/settings'
import type { ChatMessage } from '../../db/types'
import { addUserMessage, clearChat, runAssistant } from '../../ai/chat'
import { AiError, type AiErrorKind } from '../../ai/types'
import { GEMINI_LIGHT_MODEL } from '../../ai/gemini'
import { resizeImage } from '../../lib/image'
import { useOnline } from '../../lib/useOnline'
import { useToday } from '../../lib/useToday'
import Page, { Card } from '../../components/Page'
import Markdown from '../../components/Markdown'
import ProposalCard from './ProposalCard'

const QUICK_PROMPTS = [
  {
    label: 'What should I eat?',
    prompt: 'What should I eat next? Use my remaining macros and the time of day. Give 2–3 concrete options with portions and macros.',
  },
  {
    label: 'Plan my day',
    prompt:
      'Plan my meals for the rest of today so I hit my targets. Use foods from my library where possible. List each meal with portions and macros, then the day total.',
  },
  {
    label: 'Summarize today',
    prompt: 'Give me an end-of-day summary: how I did against my targets, what went well and one thing to improve tomorrow.',
  },
]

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

  if (messages === undefined || apiKey === undefined) return <Page title="Coach">{null}</Page>
  if (!apiKey.trim()) return <SetupCard />

  const last = messages.at(-1)
  const unanswered = !busy && last?.role === 'user'

  return (
    <Page
      title="Coach"
      action={
        messages.length > 0 && (
          <button
            onClick={async () => {
              if (!confirmClear) return setConfirmClear(true)
              abort.current?.abort()
              await clearChat()
              setConfirmClear(false)
              setError(null)
            }}
            onBlur={() => setConfirmClear(false)}
            className={`h-10 rounded-full px-4 text-sm font-semibold ring-1 ${
              confirmClear ? 'bg-rose-500 text-white ring-rose-500' : 'bg-neutral-900 ring-white/10 active:bg-neutral-800'
            }`}
          >
            {confirmClear ? 'Tap to clear' : 'New chat'}
          </button>
        )
      }
    >
      {messages.length === 0 && <Intro />}

      <ol className="space-y-4">
        {messages.map((m) => (
          <li key={m.id}>
            <Message
              message={m}
              today={today}
              onAnswer={m === last && !busy && online ? (answer) => void send(answer) : undefined}
            />
          </li>
        ))}
        {busy && (
          <li aria-live="polite" className="flex items-center gap-2 text-sm text-neutral-400">
            <span className="flex gap-1" aria-hidden>
              <span className="h-2 w-2 animate-pulse rounded-full bg-lime-400" />
              <span className="h-2 w-2 animate-pulse rounded-full bg-lime-400 [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-pulse rounded-full bg-lime-400 [animation-delay:300ms]" />
            </span>
            Thinking…
          </li>
        )}
        {unanswered && (
          <li role="alert" className="rounded-2xl bg-rose-500/10 p-4 text-sm ring-1 ring-rose-500/30">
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
              {error?.kind === 'server' && error.text.includes(GEMINI_LIGHT_MODEL) && (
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
      <div className="h-44" aria-hidden />
      <Composer
        busy={busy}
        online={online}
        onSend={send}
        onStop={() => abort.current?.abort()}
      />
    </Page>
  )
}

/** `onAnswer` is set only on the newest message, so old questions can't be answered twice. */
function Message({ message: m, today, onAnswer }: { message: ChatMessage; today: string; onAnswer?: (text: string) => void }) {
  if (m.role === 'user') {
    return (
      <div className="ml-10 flex flex-col items-end gap-2">
        {m.image && <img src={m.image} alt="Your photo" className="max-h-56 rounded-2xl object-cover ring-1 ring-white/10" />}
        {m.text && <p className="rounded-2xl rounded-br-md bg-lime-400/15 px-4 py-2.5 whitespace-pre-wrap text-lime-50">{m.text}</p>}
      </div>
    )
  }
  return (
    <div className="mr-4 space-y-3">
      {m.text && (
        <div className="text-neutral-200">
          <Markdown text={m.text} />
        </div>
      )}
      {m.proposals?.map((p) => <ProposalCard key={p.callId} messageId={m.id!} proposal={p} today={today} />)}
      {m.question && (
        <div>
          <p className="mb-2 font-medium text-neutral-200">{m.question.text}</p>
          {onAnswer && (
            <div className="flex flex-wrap gap-2">
              {m.question.options.map((o) => (
                <button
                  key={o}
                  onClick={() => onAnswer(o)}
                  className="min-h-11 rounded-full bg-neutral-900 px-4 text-sm font-medium text-lime-300 ring-1 ring-lime-400/40 active:bg-neutral-800"
                >
                  {o}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Intro() {
  return (
    <Card className="mb-4">
      <p className="mb-2 font-semibold">Chat with your coach</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-400">
        <li>Tell it what you ate (“2 eggs and a tabouna sandwich with tuna”) or send a photo of your plate. It estimates the macros and shows a card you can edit before logging.</li>
        <li>Ask what to eat next, for a plan for the rest of the day, or for a summary tonight.</li>
        <li>Correct a dish once and it starts from your numbers next time.</li>
        <li>It sees today’s log, the last 7 days, your targets and your food library.</li>
      </ul>
    </Card>
  )
}

function SetupCard() {
  return (
    <Page title="Coach">
      <Card>
        <p className="mb-2 font-semibold">Set up the AI coach</p>
        <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-neutral-400">
          <li>
            Get a free Gemini API key at{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-medium text-lime-400">
              aistudio.google.com/apikey
            </a>
            .
          </li>
          <li>Paste it in Settings → AI coach. It stays on this phone.</li>
        </ol>
        <Link
          to="/settings?section=ai"
          className="grid h-11 place-items-center rounded-xl bg-lime-400 font-semibold text-neutral-950 active:bg-lime-300"
        >
          Open Settings
        </Link>
      </Card>
    </Page>
  )
}

interface ComposerProps {
  busy: boolean
  online: boolean
  onSend: (text: string, image?: string) => Promise<void>
  onStop: () => void
}

function Composer({ busy, online, onSend, onStop }: ComposerProps) {
  const [text, setText] = useState('')
  const [image, setImage] = useState<string | undefined>()
  const [imageError, setImageError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const canSend = online && !busy && (text.trim() !== '' || image !== undefined)

  const grow = () => {
    const el = textarea.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`
  }

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSend) return
    const t = text
    const img = image
    setText('')
    setImage(undefined)
    requestAnimationFrame(grow)
    await onSend(t, img)
  }

  const pickImage = async (file: File | undefined) => {
    if (!file) return
    setImageError(null)
    try {
      setImage(await resizeImage(file))
    } catch {
      setImageError('Couldn’t read that photo. Try another one.')
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t border-white/10 bg-neutral-950/95 backdrop-blur">
      <div className="mx-auto max-w-lg px-4 pt-2 pb-2">
        {!online && (
          <p className="mb-2 flex items-center gap-2 text-sm text-amber-300">
            <WifiOff size={16} aria-hidden /> Offline. The coach needs internet; the Log tab still works.
          </p>
        )}
        {image ? (
          <div className="relative mb-2 inline-block">
            <img src={image} alt="Photo to send" className="h-20 rounded-xl object-cover ring-1 ring-white/10" />
            <button
              onClick={() => setImage(undefined)}
              aria-label="Remove photo"
              className="absolute -top-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-neutral-700 text-white"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.label}
                onClick={() => onSend(q.prompt)}
                disabled={busy || !online}
                className="h-9 shrink-0 rounded-full bg-neutral-900 px-3.5 text-sm font-medium text-neutral-200 ring-1 ring-white/10 active:bg-neutral-800 disabled:opacity-40"
              >
                {q.label}
              </button>
            ))}
          </div>
        )}
        {imageError && <p className="mb-2 text-sm text-rose-400">{imageError}</p>}
        <form onSubmit={submit} className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-label="Add a photo"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-neutral-800 text-neutral-200 active:bg-neutral-700"
          >
            <Camera size={20} />
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void pickImage(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <textarea
            ref={textarea}
            value={text}
            rows={1}
            onChange={(e) => {
              setText(e.target.value)
              grow()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) void submit(e)
            }}
            enterKeyHint="send"
            placeholder={image ? 'Add a note (optional)' : 'What did you eat?'}
            aria-label="Message"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl bg-neutral-800 px-4 py-2.5 text-base leading-6 outline-none focus:ring-2 focus:ring-lime-400"
          />
          {busy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-neutral-100 text-neutral-950"
            >
              <Square size={16} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lime-400 text-neutral-950 disabled:opacity-40"
            >
              <ArrowUp size={20} strokeWidth={2.5} />
            </button>
          )}
        </form>
      </div>
    </div>
  )
}
