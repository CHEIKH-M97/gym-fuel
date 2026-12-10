import { db } from '../db/schema'
import { saveFood } from '../db/logging'
import { rememberCorrections } from '../db/dishMemory'
import type { ChatMessage, ChatQuestion, Entry, LogProposal, MealPlan } from '../db/types'
import { tunisHour } from '../lib/dates'
import { kcalOf } from '../lib/macros'
import { mealForHour } from '../lib/meals'
import { buildCoachSystem } from './context'
import { getProvider } from './index'
import { cleanReply } from './cleanReply'
import { buildPlan, PROPOSE_PLAN } from './plan'
import { planText } from './planText'
import { ASK_QUESTION, COACH_TOOLS, PROPOSE_LOG, proposalFromCall, questionFromCall } from './tools'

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
  let question: ChatQuestion | undefined
  let corrects = false
  let plan: MealPlan | undefined
  const notes: string[] = []
  let planTries = 0

  const { text, raw } = await provider.runTurn({
    system,
    history,
    tools: COACH_TOOLS,
    // The cards carry the model's message, so a second request just to say "check the card" isn't needed.
    isDone: () => plan !== undefined || proposals.length > 0 || question !== undefined,
    signal,
    onToolCall: async (call) => {
      if (call.name === ASK_QUESTION.name) {
        question = questionFromCall(call) ?? undefined
        return question
          ? { status: 'shown_to_user', note: 'Wait for the answer. Do not repeat the question in your text.' }
          : { error: 'Needs a question and 2 to 4 options.' }
      }
      if (call.name === PROPOSE_PLAN.name) {
        const draft = await buildPlan(call, today)
        if (!draft) return { error: 'Needs meals with items.' }
        // One chance to fix it; after that the card says what is off.
        if (draft.plan.warnings.length && ++planTries < 2) return { status: 'not_shown', problems: draft.plan.warnings, next: 'Choose better foods and call propose_plan again.' }
        plan = draft.plan
        notes.push(cleanReply(String(call.args.reply ?? '').trim()))
        return { status: 'shown_to_user', note: 'The app adjusted the portions. This is what the user sees.', plan: planText(plan) }
      }
      if (call.name !== PROPOSE_LOG.name) return { error: `Unknown tool ${call.name}` }
      const p = proposalFromCall(call, foodsById, today, mealForHour(tunisHour()))
      if (!p.items.length) return { error: 'No valid items. Each item needs a name and macros.' }
      proposals.push(p)
      notes.push(cleanReply(String(call.args.note ?? '').trim()))
      if (call.args.replaces_last_card === true) corrects = true
      return { status: 'shown_to_user', note: 'The user will review, edit and confirm the card. It is not logged yet.' }
    },
  })

  if (corrects) await supersedeLastCard(history, proposals)

  // The message can come as a card's note, as normal text, or (rarely) both: then the fuller one wins.
  const note = [...new Set(notes)].filter(Boolean).join('\n\n')
  const reply = text.length > note.length ? text : note
  await db.chat.add({
    role: 'assistant',
    text: reply || (proposals.length || question || plan ? '' : 'I didn’t get a reply from the model. Try rephrasing.'),
    proposals: proposals.length ? proposals : undefined,
    question,
    plan,
    provider: `${provider.id}:${provider.model}`,
    raw,
    createdAt: Date.now(),
  })
}

/**
 * The new card corrects an earlier one. If that card is still waiting, it's put away; if it was already logged,
 * confirming the new card replaces what it logged, so the meal is never counted twice.
 */
async function supersedeLastCard(history: ChatMessage[], proposals: LogProposal[]): Promise<void> {
  for (const seen of [...history].reverse()) {
    if (!seen.proposals?.length) continue
    // Read it again: the user may have tapped Log while the model was thinking.
    const message = await db.chat.get(seen.id!)
    const card = message?.proposals?.findLast((p) => p.status !== 'dismissed')
    if (!card) return
    if (card.status === 'pending') await updateProposal(seen.id!, card.callId, { status: 'dismissed', replaced: true })
    else proposals[0].replaces = { messageId: seen.id!, callId: card.callId }
    return
  }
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
  await db.transaction('rw', db.entries, db.foods, db.chat, db.settings, async () => {
    if (proposal.replaces) {
      const { messageId: oldId, callId } = proposal.replaces
      const old = (await db.chat.get(oldId))?.proposals?.find((p) => p.callId === callId)
      if (old?.status === 'logged') {
        await db.entries.bulkDelete(old.entryIds ?? [])
        await updateProposal(oldId, callId, { status: 'dismissed', replaced: true, entryIds: undefined })
      }
    }
    await rememberCorrections(proposal.items)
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
