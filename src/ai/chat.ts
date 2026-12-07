import { db } from '../db/schema'
import { saveFood } from '../db/logging'
import type { ChatMessage, Entry, LogProposal } from '../db/types'
import { tunisHour } from '../lib/dates'
import { kcalOf } from '../lib/macros'
import { mealForHour } from '../lib/meals'
import { buildCoachSystem } from './context'
import { getProvider } from './index'
import { COACH_TOOLS, PROPOSE_LOG, proposalFromCall } from './tools'

/** Messages sent as context: enough for follow-ups, small enough to stay fast and cheap. */
const HISTORY_LIMIT = 20

export async function addUserMessage(text: string, image?: string): Promise<void> {
  await db.chat.add({ role: 'user', text: text.trim(), image, createdAt: Date.now() })
}

/**
 * Ask the model to answer the latest user message(s) and store its reply.
 * Throws AiError on failure; the user message stays so it can be retried.
 */
export async function runAssistant(today: string, signal?: AbortSignal): Promise<void> {
  const provider = await getProvider()
  let history = await db.chat.orderBy('id').reverse().limit(HISTORY_LIMIT).toArray()
  history.reverse()
  // Start at a user message so tool calls and their results are never split.
  const firstUser = history.findIndex((m) => m.role === 'user')
  history = firstUser === -1 ? [] : history.slice(firstUser)
  if (history.at(-1)?.role !== 'user') return

  const [system, foods] = await Promise.all([buildCoachSystem(today), db.foods.toArray()])
  const foodsById = new Map(foods.map((f) => [f.id!, f]))
  const proposals: LogProposal[] = []

  const { text, raw } = await provider.runTurn({
    system,
    history,
    tools: COACH_TOOLS,
    signal,
    onToolCall: async (call) => {
      if (call.name !== PROPOSE_LOG.name) return { error: `Unknown tool ${call.name}` }
      const p = proposalFromCall(call, foodsById, today, mealForHour(tunisHour()))
      if (!p.items.length) return { error: 'No valid items. Each item needs a name and macros.' }
      proposals.push(p)
      return { status: 'shown_to_user', note: 'The user will review, edit and confirm the card. It is not logged yet.' }
    },
  })

  await db.chat.add({
    role: 'assistant',
    text: text || (proposals.length ? '' : 'I didn’t get a reply from the model. Try rephrasing.'),
    proposals: proposals.length ? proposals : undefined,
    provider: `${provider.id}:${provider.model}`,
    raw,
    createdAt: Date.now(),
  })
}

async function updateProposal(messageId: number, callId: string, patch: Partial<LogProposal>): Promise<void> {
  await db.chat
    .where('id')
    .equals(messageId)
    .modify((m: ChatMessage) => {
      m.proposals = m.proposals?.map((p) => (p.callId === callId ? { ...p, ...patch } : p))
    })
}

/** Log a confirmed card. Optionally saves its estimated items to the food library first. */
export async function confirmProposal(messageId: number, proposal: LogProposal, saveToLibrary: boolean): Promise<void> {
  await db.transaction('rw', db.entries, db.foods, db.chat, async () => {
    const now = Date.now()
    const entries: Entry[] = []
    for (const [i, item] of proposal.items.entries()) {
      let foodId = item.foodId
      if (foodId === undefined && saveToLibrary) {
        const food = await saveFood({ name: item.name, servingLabel: item.servingLabel, p: item.p, c: item.c, f: item.f, source: 'ai' })
        foodId = food.id
      }
      entries.push({
        date: proposal.date,
        meal: proposal.meal,
        foodId,
        name: item.name,
        servingLabel: item.servingLabel,
        qty: item.qty,
        p: item.p,
        c: item.c,
        f: item.f,
        kcal: kcalOf(item),
        createdAt: now + i,
      })
    }
    const ids = (await db.entries.bulkAdd(entries, { allKeys: true })) as number[]
    await updateProposal(messageId, proposal.callId, { ...proposal, status: 'logged', entryIds: ids })
  })
}

/** Undo a confirmed card: remove its entries and make it editable again. */
export async function undoProposal(messageId: number, proposal: LogProposal): Promise<void> {
  await db.transaction('rw', db.entries, db.chat, async () => {
    if (proposal.entryIds?.length) await db.entries.bulkDelete(proposal.entryIds)
    await updateProposal(messageId, proposal.callId, { status: 'pending', entryIds: undefined })
  })
}

export async function setProposal(messageId: number, proposal: LogProposal): Promise<void> {
  await updateProposal(messageId, proposal.callId, proposal)
}

export async function clearChat(): Promise<void> {
  await db.chat.clear()
}
