import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ChevronLeft, ChevronRight, ShieldAlert, X } from 'lucide-react'
import { DAY_LABELS, exerciseById, exercisePicture } from '../../data/exercises'
import { removeGif, useGifs } from '../../db/gifs'
import ExerciseMedia from './ExerciseMedia'
import GifPicker from './GifPicker'

export default function ExercisePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const gifs = useGifs()
  const e = exerciseById.get(id)
  if (!e) return <Navigate to="/gym" replace />

  // Back to the list as it was (filters included), or to the list when opened directly.
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/gym', { replace: true }))

  return (
    <div className="pt-[env(safe-area-inset-top)]">
      <div className="relative">
        {/* A new exercise starts from scratch. */}
        <ExerciseMedia key={e.id} id={e.id} name={e.name} />
        <button
          onClick={back}
          aria-label="Back"
          className="absolute top-3 left-3 grid h-11 w-11 place-items-center rounded-full bg-neutral-950/70 text-neutral-50"
        >
          <ChevronLeft size={24} />
        </button>
      </div>

      <div className="px-4 pt-5">
        <h1 className="text-2xl font-bold">{e.name}</h1>
        <p className="mt-1 text-neutral-400">
          {DAY_LABELS[e.day]} · {e.equipment} · {e.reps} reps
        </p>

        <Section title="What it’s for">
          <p className="leading-relaxed text-neutral-200">{e.purpose}</p>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm font-medium" aria-label="Muscles worked">
            {e.primary.map((m) => (
              <li key={m} className="rounded-full bg-lime-400/15 px-3 py-1.5 text-lime-300">
                {m}
              </li>
            ))}
            {e.secondary.map((m) => (
              <li key={m} className="rounded-full bg-neutral-800 px-3 py-1.5 text-neutral-300">
                {m}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="How to do it">
          <ol className="space-y-4">
            {e.steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lime-400 text-sm font-bold text-neutral-950">
                  {i + 1}
                </span>
                <span className="pt-0.5 leading-relaxed text-neutral-200">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-2xl bg-neutral-900 p-4 leading-relaxed text-neutral-300 ring-1 ring-white/10">
            <span className="font-semibold text-neutral-50">You should feel it: </span>
            {e.feel}
          </p>
        </Section>

        <Section title="Common mistakes">
          <ul className="space-y-3">
            {e.mistakes.map((m) => (
              <li key={m.wrong} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-rose-500/15 text-rose-400">
                  <X size={16} strokeWidth={3} aria-hidden />
                </span>
                <div className="pt-0.5 leading-relaxed">
                  <p className="font-medium text-neutral-50">{m.wrong}</p>
                  <p className="text-neutral-400">{m.fix}</p>
                </div>
              </li>
            ))}
          </ul>
          {e.safety && (
            <p className="mt-4 flex gap-3 rounded-2xl bg-amber-400/10 p-4 leading-relaxed text-amber-200 ring-1 ring-amber-400/20">
              <ShieldAlert size={20} className="mt-0.5 shrink-0" aria-hidden /> {e.safety}
            </p>
          )}
        </Section>

        <Section title="Swap with">
          <ul className="overflow-hidden rounded-3xl bg-neutral-900 ring-1 ring-white/10">
            {e.swaps.map((s) => {
              const other = exerciseById.get(s)
              return (
                <li key={s} className="border-t border-white/5 first:border-t-0">
                  {other ? (
                    // Replaces this page, so Back still goes to the list.
                    <Link to={`/gym/${other.id}`} replace className="flex min-h-16 items-center gap-3 p-3 active:bg-neutral-800">
                      <img
                        src={gifs?.get(other.id) ?? exercisePicture(other.id)}
                        alt=""
                        className={`h-12 w-16 rounded-xl ${gifs?.has(other.id) ? 'bg-white object-contain' : 'object-cover'}`}
                      />
                      <span className="flex-1 font-medium">{other.name}</span>
                      <ChevronRight size={18} className="text-neutral-500" aria-hidden />
                    </Link>
                  ) : (
                    <p className="flex min-h-14 items-center px-4 text-neutral-400">{s}</p>
                  )}
                </li>
              )
            })}
          </ul>
        </Section>

        <div key={e.id} className="mt-8 flex items-start gap-3">
          <GifPicker label={gifs?.has(e.id) ? 'Change GIF' : 'Add a GIF'} exerciseId={e.id} />
          {gifs?.has(e.id) && (
            <button onClick={() => removeGif(e.id)} className="h-12 px-3 text-sm font-semibold text-rose-400">
              Remove GIF
            </button>
          )}
        </div>

        <p className="mt-6 mb-4 text-xs leading-relaxed text-neutral-500">
          {gifs?.has(e.id) && (
            <>
              GIF: your own copy,{' '}
              <a href="https://gymvisual.com/" target="_blank" rel="noreferrer" className="underline">
                © Gym visual — https://gymvisual.com/
              </a>
              .{' '}
            </>
          )}
          Video:{' '}
          <a href="https://wger.de" target="_blank" rel="noreferrer" className="underline">
            wger.de
          </a>{' '}
          by Goulart,{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
            CC BY-SA 4.0
          </a>
          , trimmed. Stop if an exercise hurts.
        </p>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}
