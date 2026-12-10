import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigationType, useSearchParams } from 'react-router'
import { ImagePlus, Search } from 'lucide-react'
import { DAY_LABELS, DAYS, EQUIPMENT, MUSCLE_LABELS, MUSCLES, type Exercise, type Muscle } from '../../data/exercises'
import { LIBRARY } from '../../data/library'
import { useSavedGifs, type SavedGifs } from '../../db/gifs'
import Page from '../../components/Page'
import ExerciseImage from './ExerciseImage'

/** The exercise library: muscles first, then their exercises. Filters live in the URL, so Back works as expected. */
export default function GymPage() {
  const [params, setParams] = useSearchParams()
  const saved = useSavedGifs()
  const q = params.get('q') ?? ''
  const day = params.get('day')
  const muscle = params.get('muscle') as Muscle | null
  const equipment = params.get('equipment')

  const set = (key: string, value: string | null) =>
    setParams(
      (p) => {
        if (value) p.set(key, value)
        else p.delete(key)
        return p
      },
      { replace: true },
    )

  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const matching = LIBRARY.filter((e) => {
    if (day && e.day !== day) return false
    if (muscle && e.muscle !== muscle) return false
    if (!words.length) return true
    const text = [e.name, MUSCLE_LABELS[e.muscle], e.equipment, e.day ? DAY_LABELS[e.day] : '', ...e.primary].join(' ').toLowerCase()
    return words.every((w) => text.includes(w))
  })
  const found = equipment ? matching.filter((e) => e.equipment === equipment) : matching
  const browsing = !!(q || day || muscle || equipment)

  return (
    <Page
      title={muscle ? MUSCLE_LABELS[muscle] : 'Exercises'}
      back={muscle ? { to: '/gym', label: 'All muscles' } : undefined}
      action={
        <Link
          to="/settings?section=gifs"
          aria-label="Exercise GIFs"
          className="-mr-2.5 grid h-11 w-11 place-items-center rounded-full text-neutral-400 active:bg-neutral-800"
        >
          <ImagePlus size={24} aria-hidden />
        </Link>
      }
    >
      <label className="flex h-12 items-center gap-2 rounded-2xl bg-neutral-900 px-4 ring-1 ring-white/10 focus-within:ring-lime-400/60">
        <Search size={18} className="shrink-0 text-neutral-500" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => set('q', e.target.value)}
          placeholder={muscle ? `Search ${MUSCLE_LABELS[muscle].toLowerCase()}` : `Search ${LIBRARY.length} exercises`}
          aria-label="Search exercises"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-500"
        />
      </label>

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none]">
        {!muscle && DAYS.map((d) => <Chip key={d} label={DAY_LABELS[d]} active={day === d} onClick={() => set('day', day === d ? null : d)} />)}
        {!muscle && browsing && <span className="my-2 w-px shrink-0 bg-white/15" aria-hidden />}
        {browsing &&
          EQUIPMENT.filter((x) => x === equipment || matching.some((e) => e.equipment === x)).map((x) => (
            <Chip key={x} label={x} active={equipment === x} onClick={() => set('equipment', equipment === x ? null : x)} />
          ))}
      </div>

      {browsing ? (
        // A new list for every filter, so it starts from its top again.
        <Results key={params.toString()} id={params.toString()} exercises={found} saved={saved} onClear={() => setParams({}, { replace: true })} />
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3">
          {MUSCLES.map((m) => {
            const own = LIBRARY.filter((e) => e.muscle === m)
            return (
              <Link
                key={m}
                to={`/gym?muscle=${m}`}
                className="block overflow-hidden rounded-3xl bg-neutral-900 ring-1 ring-white/10 transition-transform active:scale-[0.98]"
              >
                <ExerciseImage exercise={own[0]} saved={saved} className="aspect-[3/2]" />
                <div className="p-3">
                  <p className="text-lg leading-snug font-bold text-neutral-50">{MUSCLE_LABELS[m]}</p>
                  <p className="text-sm text-neutral-400">{own.length} exercises</p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </Page>
  )
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
        active ? 'bg-lime-400 text-neutral-950' : 'bg-neutral-900 text-neutral-300 ring-1 ring-white/10 active:bg-neutral-800'
      }`}
    >
      {label}
    </button>
  )
}

/** Cards added each time the end of the list comes near. */
const PAGE_SIZE = 24

/** Where each list was left, so Back from an exercise returns to the same spot. */
const leftAt = new Map<string, { shown: number; y: number }>()

interface ResultsProps {
  id: string
  exercises: Exercise[]
  saved: SavedGifs | undefined
  onClear: () => void
}

function Results({ id, exercises, saved, onClear }: ResultsProps) {
  const arrival = useNavigationType()
  const [shown, setShown] = useState(() => (arrival === 'POP' ? leftAt.get(id)?.shown : undefined) ?? PAGE_SIZE)
  const end = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const y = arrival === 'POP' ? leftAt.get(id)?.y : arrival === 'PUSH' ? 0 : undefined
    if (y === undefined) return
    // After the app's own scroll-to-top on a new screen.
    const frame = requestAnimationFrame(() => window.scrollTo(0, y))
    return () => cancelAnimationFrame(frame)
    // Only when the list first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const more = exercises.length > shown
  useEffect(() => {
    if (!more || !end.current) return
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && setShown((n) => n + PAGE_SIZE), { rootMargin: '600px 0px' })
    observer.observe(end.current)
    return () => observer.disconnect()
    // `shown`: observe again after each batch, in case the end is still near.
  }, [more, shown])

  if (!exercises.length)
    return (
      <div className="mt-10 text-center">
        <p className="text-neutral-400">No exercise matches.</p>
        <button onClick={onClear} className="mt-3 h-11 px-4 font-semibold text-lime-400">
          Clear search and filters
        </button>
      </div>
    )

  const visible = exercises.slice(0, shown)
  const best = visible.filter((e) => e.best)
  const others = visible.filter((e) => !e.best)
  const grid = (list: Exercise[]) => (
    <div className="grid grid-cols-2 gap-3">
      {list.map((e) => (
        <ExerciseCard key={e.id} exercise={e} saved={saved} />
      ))}
    </div>
  )

  return (
    <div onClickCapture={() => leftAt.set(id, { shown, y: window.scrollY })}>
      <p className="mt-4 text-sm text-neutral-400">{exercises.length === 1 ? '1 exercise' : `${exercises.length} exercises`}</p>
      {best.length > 0 && (
        <section className="mt-3">
          <h2 className="mb-3 text-lg font-bold">Best picks</h2>
          {grid(best)}
        </section>
      )}
      {others.length > 0 && (
        <section className="mt-6">
          {best.length > 0 && <h2 className="mb-3 text-lg font-bold">More</h2>}
          {grid(others)}
        </section>
      )}
      {more && <div ref={end} className="h-10" aria-hidden />}
    </div>
  )
}

function ExerciseCard({ exercise: e, saved }: { exercise: Exercise; saved: SavedGifs | undefined }) {
  return (
    <Link
      to={`/gym/${e.id}`}
      className="block overflow-hidden rounded-3xl bg-neutral-900 ring-1 ring-white/10 transition-transform active:scale-[0.98]"
    >
      <ExerciseImage exercise={e} saved={saved} className="aspect-[3/2]" />
      <div className="p-3">
        <p className="line-clamp-3 leading-snug font-semibold text-neutral-50">{e.name}</p>
        <p className="mt-0.5 text-sm text-neutral-400">{e.equipment}</p>
      </div>
    </Link>
  )
}
