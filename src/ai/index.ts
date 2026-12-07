import { getSetting } from '../db/settings'
import { createGemini, GEMINI_DEFAULT_MODEL } from './gemini'
import { AiError, type AiProvider } from './types'

/** The configured provider. Add other providers (Groq, Claude) here behind a setting. */
export async function getProvider(): Promise<AiProvider> {
  const [key, model] = await Promise.all([getSetting('geminiApiKey'), getSetting('geminiModel')])
  if (!key.trim()) throw new AiError('no-key', 'Add your Gemini API key in Settings → AI coach.')
  return createGemini(key.trim(), model.trim() || GEMINI_DEFAULT_MODEL)
}

export { AiError } from './types'
