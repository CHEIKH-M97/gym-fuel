import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pause, Play, WifiOff } from 'lucide-react'
import { exercisePicture, exerciseVideo } from '../../data/exercises'

/** The movement, looping without sound. Plays by itself unless Reduce Motion is on. */
export default function ExerciseVideo({ id, name, extra }: { id: string; name: string; extra?: ReactNode }) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = video.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Refused in Low Power Mode: the play button is shown instead.
    el.play().catch(() => {})
  }, [])

  useEffect(() => {
    if (video.current) video.current.playbackRate = slow ? 0.5 : 1
  }, [slow])

  const toggle = () => {
    const el = video.current
    if (!el) return
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  return (
    <div className="relative bg-neutral-900">
      <video
        ref={video}
        src={exerciseVideo(id)}
        poster={exercisePicture(id)}
        aria-label={`${name}: video of the movement`}
        muted
        loop
        playsInline
        preload="auto"
        disableRemotePlayback
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}
        className="aspect-[3/2] w-full object-cover"
      />
      {failed ? (
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          <p className="flex min-h-11 items-center gap-2 rounded-2xl bg-neutral-950/80 px-4 text-sm text-amber-300">
            <WifiOff size={16} className="shrink-0" aria-hidden /> The video needs internet.
          </p>
          {extra}
        </div>
      ) : (
        <div className="absolute right-3 bottom-3 flex gap-2">
          {extra}
          <button
            onClick={() => setSlow(!slow)}
            aria-pressed={slow}
            className={`h-11 rounded-full px-4 text-sm font-semibold ${slow ? 'bg-lime-400 text-neutral-950' : 'bg-neutral-950/70 text-neutral-50'}`}
          >
            Slow
          </button>
          <button
            onClick={toggle}
            aria-label={playing ? 'Pause' : 'Play'}
            className="grid h-11 w-11 place-items-center rounded-full bg-neutral-950/70 text-neutral-50"
          >
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-px" />}
          </button>
        </div>
      )}
    </div>
  )
}
