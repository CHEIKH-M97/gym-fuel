import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ChevronLeft, ChevronRight, ShieldAlert, X } from 'lucide-react'
import { DAY_LABELS } from '../../data/exercises'
import { exerciseById, similarTo } from '../../data/library'
import { removeGif, useSavedGifs } from '../../db/gifs'
import ExerciseImage from './ExerciseImage'
import ExerciseMedia from './ExerciseMedia'
import GifPicker from './GifPicker'

export default function ExercisePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const saved = useSavedGifs()
  const e = exerciseById.get(id)
  if (!e) return <Navigate to="/gym" replace />

  // Back to the list as it was (filters included), or to the list when opened directly.
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/gym', { replace: true }))

  return (
    <div className="pt-[calc(env(safe-area-inset-top)+0.25rem)]">
      <div className="px-4">
        {/* Keeps the white GIF below the area iOS blurs and darkens at the top of the screen. */}
        <button onClick={back} className="-ml-1 flex h-11 items-center gap-0.5 pr-4 text-sm font-medium text-lime-400">
          <ChevronLeft size={18} aria-hidden /> Back
        </button>
        <div className="overflow-hidden rounded-3xl">
          {/* A new exercise starts from scratch. */}
          <ExerciseMedia key={e.id} exercise={e} saved={saved} />
        </div>
      </div>

      <div className="px-4 pt-5">
        <h1 className="text-2xl font-bold">{e.name}</h1>
        <p className="mt-1 text-neutral-400">
          {[e.day && DAY_LABELS[e.day], e.equipment, e.reps && `${e.reps} reps`].filter(Boolean).join(' · ')}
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
          {e.feel && (
            <p className="mt-4 rounded-2xl bg-neutral-900 p-4 leading-relaxed text-neutral-300 ring-1 ring-white/10">
              <span className="font-semibold text-neutral-50">You should feel it: </span>
              {e.feel}
            </p>
          )}
        </Section>

        {e.mistakes.length > 0 && (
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
        )}

        <Section title="Swap with">
          <ul className="overflow-hidden rounded-3xl bg-neutral-900 ring-1 ring-white/10">
            {similarTo(e).map((o) => (
              <li key={o.id} className="border-t border-white/5 first:border-t-0">
                {/* Replaces this page, so Back still goes to the list. */}
                <Link to={`/gym/${o.id}`} replace className="flex min-h-16 items-center gap-3 p-3 active:bg-neutral-800">
                  <ExerciseImage exercise={o} saved={saved} className="h-14 w-16 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{o.name}</span>
                    <span className="block text-sm text-neutral-400">{o.equipment}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-neutral-500" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <div key={e.id} className="mt-8 flex items-start gap-3">
          <GifPicker label={saved?.has(e.gif) ? 'Change GIF' : 'Add a GIF'} number={e.gif} />
          {saved?.has(e.gif) && (
            <button onClick={() => removeGif(e.gif)} className="h-12 px-3 text-sm font-semibold text-rose-400">
              Remove GIF
            </button>
          )}
        </div>

        <p className="mt-6 mb-4 text-xs leading-relaxed text-neutral-500">
          {saved?.has(e.gif) && (
            <>
              GIF: your own copy, <Source href="https://gymvisual.com/">© Gym visual — https://gymvisual.com/</Source>.{' '}
            </>
          )}
          {e.video ? (
            <>
              Video: <Source href="https://wger.de">wger.de</Source> by Goulart,{' '}
              <Source href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Source>, trimmed.{' '}
            </>
          ) : (
            <>
              Steps: <Source href="https://github.com/hasaneyldrm/exercises-dataset">exercises-dataset</Source> (MIT).{' '}
            </>
          )}
          Stop if an exercise hurts.
        </p>
      </div>
    </div>
  )
}

function Source({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline">
      {children}
    </a>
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
