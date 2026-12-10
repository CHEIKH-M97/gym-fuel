import type { ChatMessage } from '../db/types'
import { cleanParts, cleanReply, hasLeakedThinking } from './cleanReply'
import { planText } from './planText'
import { AiError, type AiProvider, type ToolCall, type TurnRequest } from './types'

// Gemini Interactions API, called directly from the phone (CORS is allowed).
// store:false = stateless: Google does not keep the conversation; the app
// sends the history itself and keeps it on the device.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions'

/** Current stable Flash model (Dec 2026). Changeable in Settings. */
export const GEMINI_DEFAULT_MODEL = 'gemini-3.8-flash'
export const GEMINI_MODEL_SUGGESTIONS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-4-hydrogen']

/** Tool-call round trips allowed in one turn (each is one request). */
const MAX_ROUNDS = 5
/** Photos are resent only while they are this recent (in messages), to keep requests small. */
const IMAGE_WINDOW = 4

type Step = { type: string } & Record<string, unknown>

/** Waits before retrying when Gemini is overloaded (HTTP 5xx). Overload spikes are usually short. */
const RETRY_DELAYS_MS = [1500, 4000]
/** Lighter model suggested when the default is overloaded. */
export const GEMINI_LIGHT_MODEL = 'gemini-3.5-flash-lite'

/** Model ids that rejected thinking_level; retried without it for the rest of the session. */
const noThinkingLevel = new Set<string>()

export function createGemini(apiKey: string, model: string): AiProvider {
  /** `thinking`: "low" keeps chat fast; photos get "medium" because portions are hard to judge. */
  async function post(body: Record<string, unknown>, signal?: AbortSignal, thinking: 'low' | 'medium' = 'low', attempt = 0): Promise<Step[]> {
    const withThinking = !noThinkingLevel.has(model)
    const request = withThinking ? { ...body, generation_config: { thinking_level: thinking } } : body
    let res: Response
    try {
      res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ model, store: false, ...request }),
        signal,
      })
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new AiError('cancelled', 'Stopped.')
      throw new AiError('offline', 'Can’t reach Gemini. Check your internet connection.')
    }
    const json: unknown = await res.json().catch(() => null)
    if (!res.ok) {
      const err = readError(json)
      if (res.status === 400 && withThinking && /thinking/i.test(err.message)) {
        noThinkingLevel.add(model)
        return post(body, signal, thinking, attempt)
      }
      if (res.status >= 500 && attempt < RETRY_DELAYS_MS.length) {
        await wait(RETRY_DELAYS_MS[attempt], signal)
        return post(body, signal, thinking, attempt + 1)
      }
      throw toAiError(res.status, err, model)
    }
    const data = (json ?? {}) as { steps?: Step[]; outputs?: Step[]; status?: string }
    if (data.status === 'failed') throw new AiError('server', 'Gemini could not finish the reply. Try again.')
    return data.steps ?? data.outputs ?? []
  }

  return {
    id: 'gemini',
    label: 'Gemini',
    model,

    async runTurn({ system, history, tools, onToolCall, isDone, signal }: TurnRequest) {
      const base = toInput(history, model)
      const thinking = history.at(-1)?.image ? 'medium' : 'low'
      const toolDefs = tools.map((t) => ({ type: 'function', ...t }))
      const replies: string[] = []
      const transcript: Step[] = []
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const steps = (await post({ system_instruction: system, input: [...base, ...transcript], tools: toolDefs }, signal, thinking)).filter(
          (s) => s.type !== 'user_input',
        )
        // Keep every model step (thoughts included, unchanged): stateless mode requires them on the next request.
        transcript.push(...steps)
        const calls = steps.filter((s) => s.type === 'function_call')
        replies.push(...steps.filter((s) => s.type === 'model_output').map(stepText))
        if (!calls.length) break
        for (const s of calls) {
          const call = readCall(s)
          let result: unknown
          try {
            result = await onToolCall(call)
          } catch (e) {
            result = { error: (e as Error).message }
          }
          transcript.push({
            type: 'function_result',
            name: call.name,
            call_id: call.id,
            result: [{ type: 'text', text: JSON.stringify(result) }],
          })
        }
        if (isDone?.()) break
      }
      let text = joinReplies(replies)
      if (hasLeakedThinking(text) && !isDone?.()) {
        // The answer is buried in the model's notes: ask once more for the answer alone.
        try {
          const ask = { type: 'user_input', content: [{ type: 'text', text: 'Send only the final answer to my last message, without your notes.' }] }
          const steps = await post({ system_instruction: system, input: [...base, ...transcript, ask] }, signal, thinking)
          const again = joinReplies(steps.filter((s) => s.type === 'model_output').map(stepText))
          if (again && !hasLeakedThinking(again)) text = again
        } catch (e) {
          if (e instanceof AiError && e.kind === 'cancelled') throw e
        }
      }
      return { text, raw: transcript }
    },

    async ping(signal) {
      await post({ input: [{ type: 'user_input', content: [{ type: 'text', text: 'Reply with the single word OK.' }] }] }, signal)
    },
  }
}

/** Chat rows → Interactions API input steps. */
function toInput(history: ChatMessage[], model: string): Step[] {
  return history.flatMap((m, i): Step[] => {
    if (m.role === 'assistant') {
      // Native steps carry thought signatures that only the same model accepts; other turns go as plain text.
      // Turns with leaked reasoning also go as (cleaned) text, so the model doesn't see that as the way to answer.
      const raw = Array.isArray(m.raw) ? (m.raw as Step[]) : []
      const leaked = raw.some((s) => s.type === 'model_output' && hasLeakedThinking(contentParts(s.content).join('')))
      if (m.provider === `gemini:${model}` && raw.length && !leaked) return raw
      const text = [cleanReply(m.text), m.plan && planText(m.plan)].filter(Boolean).join('\n\n')
      return text ? [{ type: 'model_output', content: [{ type: 'text', text }] }] : []
    }
    const content: Record<string, unknown>[] = []
    if (m.image) {
      const match = /^data:([^;]+);base64,(.*)$/.exec(m.image)
      if (match && history.length - i <= IMAGE_WINDOW) content.push({ type: 'image', mime_type: match[1], data: match[2] })
      else content.push({ type: 'text', text: '[The user sent a photo here earlier. It is no longer attached.]' })
    }
    content.push({ type: 'text', text: m.text || 'Log this.' })
    return [{ type: 'user_input', content }]
  })
}

function readCall(s: Step): ToolCall {
  let args = s.arguments ?? s.args ?? {}
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args)
    } catch {
      args = {}
    }
  }
  return {
    id: String(s.id ?? s.call_id ?? crypto.randomUUID()),
    name: String(s.name ?? ''),
    args: (args && typeof args === 'object' ? args : {}) as Record<string, unknown>,
  }
}

function contentParts(content: unknown): string[] {
  if (typeof content === 'string') return [content]
  if (!Array.isArray(content)) return []
  return content
    .map((c) => (c && typeof c === 'object' && (c as { type?: string }).type === 'text' ? String((c as { text?: unknown }).text ?? '') : ''))
    .filter(Boolean)
}

const stepText = (s: Step) => cleanParts(contentParts(s.content))

const joinReplies = (replies: string[]) => replies.filter(Boolean).join('\n\n').trim()

interface ApiError {
  message: string
  status: string
  reason: string
}

/** Google errors look like {error:{code,message,status,details}}, sometimes wrapped in an array. */
function readError(json: unknown): ApiError {
  const body = Array.isArray(json) ? json[0] : json
  const e = (body as { error?: Record<string, unknown> } | null)?.error ?? {}
  const details = Array.isArray(e.details) ? (e.details as { reason?: string }[]) : []
  return {
    message: String(e.message ?? ''),
    status: String(e.status ?? e.code ?? ''),
    reason: details.find((d) => d.reason)?.reason ?? '',
  }
}

function toAiError(http: number, err: ApiError, model: string): AiError {
  const detail = err.message ? ` (${err.message})` : ''
  if (err.reason === 'API_KEY_INVALID' || http === 401 || http === 403)
    return new AiError('auth', 'Gemini rejected the API key. Check it in Settings → AI coach.')
  if (http === 429) {
    const perDay = /(\d+) requests per day/i.exec(err.message)?.[1]
    // Each model has its own free quota, so the lighter one usually still works.
    const lighter = model === GEMINI_LIGHT_MODEL ? '' : ` Or switch to ${GEMINI_LIGHT_MODEL}, which has its own limit (change it back in Settings → AI coach).`
    return new AiError(
      'rate-limit',
      (perDay
        ? `You’ve used today’s ${perDay} free messages for ${model}. Try again tomorrow.`
        : 'Gemini’s free limit was hit. Wait a minute, then tap Retry.') + lighter,
    )
  }
  if (http === 404 || (/model/i.test(err.message) && /not (found|supported)|unknown|invalid/i.test(err.message)))
    return new AiError('model', `The model “${model}” isn’t available. Pick another in Settings → AI coach.${detail}`)
  if (http >= 500)
    return new AiError(
      'server',
      `${model} is overloaded on Google’s side right now (temporary, not a problem with your key). Tap Retry in a minute` +
        (model === GEMINI_LIGHT_MODEL ? '.' : `, or switch the model to ${GEMINI_LIGHT_MODEL} in Settings → AI coach.`),
    )
  return new AiError('other', `Gemini error ${http}${detail}`)
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AiError('cancelled', 'Stopped.'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new AiError('cancelled', 'Stopped.'))
      },
      { once: true },
    )
  })
}
