import type { ChatMessage } from '../../db/types'
import { cleanReply } from '../../ai/cleanReply'
import { TIME_ZONE } from '../../lib/dates'
import Markdown from '../../components/Markdown'
import CoachOrb from './CoachOrb'
import PlanCard from './PlanCard'
import ProposalCard from './ProposalCard'

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })

interface Props {
  message: ChatMessage
  today: string
  /** The coach is looking at this photo right now. */
  scanning?: boolean
  /** Set only on the newest message, so old questions can't be answered twice. */
  onAnswer?: (text: string) => void
}

export default function Message({ message: m, today, scanning, onAnswer }: Props) {
  if (m.role === 'user') {
    return (
      <div className="ml-12 flex flex-col items-end gap-2">
        {m.image && (
          <div className={`relative overflow-hidden rounded-3xl rounded-br-lg ring-1 ring-white/15 ${scanning ? 'coach-scan' : ''}`}>
            <img src={m.image} alt="Your photo" className="max-h-72 object-cover" />
          </div>
        )}
        {m.text && (
          <p className="rounded-3xl rounded-br-lg bg-gradient-to-br from-lime-300 to-emerald-300 px-4 py-2.5 font-medium whitespace-pre-wrap text-neutral-950">
            {m.text}
          </p>
        )}
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm">
        <CoachOrb size={24} />
        <span className="font-semibold">Coach</span>
        <span className="text-xs text-neutral-500 tabular-nums">{timeFmt.format(m.createdAt)}</span>
      </p>
      {m.text && (
        <div className="text-neutral-200">
          <Markdown text={cleanReply(m.text)} />
        </div>
      )}
      {m.proposals?.map((p) => <ProposalCard key={p.callId} messageId={m.id!} proposal={p} today={today} />)}
      {m.plan && <PlanCard plan={m.plan} />}
      {m.question && (
        <div>
          <p className="mb-2.5 text-lg leading-snug font-semibold text-neutral-50">{m.question.text}</p>
          {onAnswer && (
            <div className="flex flex-wrap gap-2">
              {m.question.options.map((o, i) => (
                <button
                  key={o}
                  onClick={() => onAnswer(o)}
                  style={{ animationDelay: `${150 + i * 70}ms` }}
                  className="coach-border coach-rise min-h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-neutral-50 active:bg-neutral-800"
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
