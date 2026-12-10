import { useEffect, useRef, useState } from 'react'
import { Dumbbell } from 'lucide-react'
import { exercisePicture, type Exercise } from '../../data/exercises'
import { useGifUrl, type SavedGifs } from '../../db/gifs'

interface Props {
  exercise: Exercise
  saved: SavedGifs | undefined
  className?: string
}

/** An exercise's small picture: its GIF, else its photo, else an icon. GIFs are loaded only near the screen. */
export default function ExerciseImage({ exercise: e, saved, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const savedAt = saved?.get(e.gif)
  const url = useGifUrl(e.gif, savedAt, near)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '300px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className={`relative grid place-items-center overflow-hidden ${savedAt ? 'bg-white' : 'bg-neutral-800'} ${className}`}>
      {url ? (
        // Out of the layout: in it, a square GIF would stretch this wider box and get cut off.
        <img src={url} alt="" className="absolute inset-0 h-full w-full object-contain" />
      ) : savedAt || !saved ? null : e.video ? (
        <img src={exercisePicture(e.id)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <Dumbbell size={28} className="text-neutral-600" aria-hidden />
      )}
    </div>
  )
}
