import type { ChatMessage } from '../db/types'

/** A function the model may call. `parameters` is a JSON Schema object. */
export interface ToolDef {
  name: string
  description: string
  parameters: Record<string, unknown>
  /** A helper the user never sees: text the model writes alongside the call is a draft and isn't shown. */
  internal?: boolean
}

export interface ToolCall {
  id: string
  name: string
  args: Record<string, unknown>
}

export interface TurnRequest {
  system: string
  /** Conversation so far, oldest first; the last message is the user's. */
  history: ChatMessage[]
  tools: ToolDef[]
  /** Runs a tool call and returns the result sent back to the model. */
  onToolCall: (call: ToolCall) => Promise<unknown>
  signal?: AbortSignal
}

export interface TurnResult {
  text: string
  /** Provider-native transcript of this turn, stored and replayed on later turns. */
  raw: unknown[]
}

/**
 * An AI backend. Gemini is the only one today; Groq or Claude can be added by
 * implementing this interface and registering it in ai/index.ts.
 */
export interface AiProvider {
  id: string
  label: string
  model: string
  /** One assistant turn, including any tool-call round trips. */
  runTurn(req: TurnRequest): Promise<TurnResult>
  /** Cheap request that checks the key and model. */
  ping(signal?: AbortSignal): Promise<void>
}

export type AiErrorKind = 'no-key' | 'auth' | 'model' | 'rate-limit' | 'offline' | 'server' | 'cancelled' | 'other'

export class AiError extends Error {
  readonly kind: AiErrorKind
  constructor(kind: AiErrorKind, message: string) {
    super(message)
    this.kind = kind
    this.name = 'AiError'
  }
}
