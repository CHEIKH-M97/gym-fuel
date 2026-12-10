import { useState } from 'react'
import { Clapperboard, PersonStanding } from 'lucide-react'
import { useGifs } from '../../db/gifs'
import ExerciseVideo from './ExerciseVideo'

/** Top of the exercise page: the user's GIF when there is one, with the real video a tap away. */
export default function ExerciseMedia({ id, name }: { id: string; name: string }) {
  const gifs = useGifs()
  const [showVideo, setShowVideo] = useState(false)
  const gif = gifs?.get(id)

  if (!gifs) return <div className="aspect-[3/2] w-full bg-neutral-900" />
  if (!gif) return <ExerciseVideo id={id} name={name} />

  if (showVideo)
    return (
      <ExerciseVideo
        id={id}
        name={name}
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
    <div className="relative grid aspect-[3/2] w-full place-items-center bg-white">
      <img src={gif} alt={`${name}: animation of the movement`} className="absolute inset-0 m-auto h-full object-contain" />
      <button
        onClick={() => setShowVideo(true)}
        className="absolute right-3 bottom-3 flex h-11 items-center gap-1.5 rounded-full bg-neutral-950/85 px-4 text-sm font-semibold text-neutral-50"
      >
        <Clapperboard size={18} aria-hidden /> Real video
      </button>
    </div>
  )
}
