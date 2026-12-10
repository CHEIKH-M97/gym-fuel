import { useState } from 'react'
import { Clapperboard, Dumbbell, PersonStanding } from 'lucide-react'
import type { Exercise } from '../../data/exercises'
import { useGifUrl, type SavedGifs } from '../../db/gifs'
import ExerciseVideo from './ExerciseVideo'

/** Top of the exercise page: the GIF when there is one, with the real video (if any) a tap away. */
export default function ExerciseMedia({ exercise: e, saved }: { exercise: Exercise; saved: SavedGifs | undefined }) {
  const [showVideo, setShowVideo] = useState(false)
  const savedAt = saved?.get(e.gif)
  const gif = useGifUrl(e.gif, savedAt)

  if (!saved) return <div className="aspect-[3/2] w-full bg-neutral-900" />

  if (!savedAt)
    return e.video ? (
      <ExerciseVideo id={e.id} name={e.name} />
    ) : (
      <div className="grid aspect-[2/1] w-full place-items-center bg-neutral-900">
        <Dumbbell size={48} className="text-neutral-700" aria-hidden />
      </div>
    )

  if (showVideo)
    return (
      <ExerciseVideo
        id={e.id}
        name={e.name}
        extra={
          <button
            onClick={() => setShowVideo(false)}
            className="flex h-11 items-center gap-1.5 rounded-full bg-neutral-950/70 px-4 text-sm font-semibold text-neutral-50"
          >
            <PersonStanding size={18} aria-hidden /> GIF
          </button>
        }
      />
    )

  return (
    // These GIFs have a white background and are small, so they aren't stretched to the full width.
    <div className="relative aspect-[3/2] w-full bg-white">
      {gif && <img src={gif} alt={`${e.name}: animation of the movement`} className="absolute inset-0 m-auto h-full object-contain" />}
      {e.video && (
        <button
          onClick={() => setShowVideo(true)}
          className="absolute right-3 bottom-3 flex h-11 items-center gap-1.5 rounded-full bg-neutral-950/85 px-4 text-sm font-semibold text-neutral-50"
        >
          <Clapperboard size={18} aria-hidden /> Real video
        </button>
      )}
    </div>
  )
}
