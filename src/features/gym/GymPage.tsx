import { Link, useSearchParams } from 'react-router'
import { ImagePlus, Search } from 'lucide-react'
import { DAY_LABELS, DAYS, EQUIPMENT, exercisePicture, EXERCISES, MUSCLE_LABELS, MUSCLES, type Exercise } from '../../data/exercises'
import { useGifs } from '../../db/gifs'
import Page from '../../components/Page'

/** The exercise library, grouped by muscle. Filters live in the URL, so they survive opening an exercise. */
export default function GymPage() {
  const [params, setParams] = useSearchParams()
  const gifs = useGifs()
  const q = params.get('q') ?? ''
  const day = params.get('day')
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
  const found = EXERCISES.filter((e) => {
    if (day && e.day !== day) return false
    if (equipment && e.equipment !== equipment) return false
    const text = [e.name, MUSCLE_LABELS[e.muscle], e.equipment, DAY_LABELS[e.day], ...e.primary].join(' ').toLowerCase()
    return words.every((w) => text.includes(w))
  })

  const chip = (label: string, active: boolean, onClick: () => void) => (
    <button
      key={label}
      onClick={onClick}
      aria-pressed={active}
      className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
        active ? 'bg-lime-400 text-neutral-950' : 'bg-neutral-900 text-neutral-300 ring-1 ring-white/10 active:bg-neutral-800'
      }`}
    >
      {label}
    </button>
  )

  return (
    <Page
      title="Exercises"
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
          placeholder="Search, e.g. chest or cable"
          aria-label="Search exercises"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-500"
        />
      </label>

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none]">
        {DAYS.map((d) => chip(DAY_LABELS[d], day === d, () => set('day', day === d ? null : d)))}
        <span className="my-2 w-px shrink-0 bg-white/15" aria-hidden />
        {EQUIPMENT.map((e) => chip(e, equipment === e, () => set('equipment', equipment === e ? null : e)))}
      </div>

      {MUSCLES.map((m) => {
        const own = found.filter((e) => e.muscle === m)
        if (!own.length) return null
        return (
          <section key={m} className="mt-6">
            <h2 className="mb-3 text-lg font-bold">{MUSCLE_LABELS[m]}</h2>
            <div className="grid grid-cols-2 gap-3">
              {own.map((e) => (
                <ExerciseCard key={e.id} exercise={e} gif={gifs?.get(e.id)} />
              ))}
            </div>
          </section>
        )
      })}

      {!found.length && (
        <div className="mt-10 text-center">
          <p className="text-neutral-400">No exercise matches.</p>
          <button onClick={() => setParams({}, { replace: true })} className="mt-3 h-11 px-4 font-semibold text-lime-400">
            Clear search and filters
          </button>
        </div>
      )}
    </Page>
  )
}

function ExerciseCard({ exercise: e, gif }: { exercise: Exercise; gif?: string }) {
  return (
    <Link
      to={`/gym/${e.id}`}
      className="block overflow-hidden rounded-3xl bg-neutral-900 ring-1 ring-white/10 transition-transform active:scale-[0.98]"
    >
      <img
        src={gif ?? exercisePicture(e.id)}
        alt=""
        loading="lazy"
        className={`aspect-[3/2] w-full ${gif ? 'bg-white object-contain' : 'bg-neutral-800 object-cover'}`}
      />
      <div className="p-3">
        <p className="leading-snug font-semibold text-neutral-50">{e.name}</p>
        <p className="mt-0.5 text-sm text-neutral-400">{e.equipment}</p>
      </div>
    </Link>
  )
}
