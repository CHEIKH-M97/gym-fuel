import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Flashlight, FlashlightOff, X } from 'lucide-react'
import { isBarcode } from '../../lib/off'

interface Props {
  onCode: (code: string) => void
  onClose: () => void
}

/** Full-screen camera scanner with a manual-entry fallback. Mount it only while open. */
export default function ScannerOverlay({ onCode, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const track = useRef<MediaStreamTrack | null>(null)
  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting')
  const [message, setMessage] = useState('Starting camera…')
  const [torch, setTorch] = useState<boolean | null>(null) // null = not supported
  const [typed, setTyped] = useState('')
  const done = useRef(false)

  const finish = (code: string) => {
    if (done.current) return
    done.current = true
    onCode(code)
  }

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | null = null
    let timer = 0
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error')
        setMessage('This browser can’t use the camera. Type the barcode number below.')
        return
      }
      try {
        const [s, { createDetector }] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
          import('../../lib/scanner'),
        ])
        stream = s
        if (stopped) return s.getTracks().forEach((t) => t.stop())
        const v = video.current!
        v.srcObject = s
        await v.play()
        const t = s.getVideoTracks()[0]
        track.current = t
        // Torch is only exposed by some browsers (not in the TS DOM types).
        if ((t.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch(false)
        const detector = createDetector()
        setStatus('scanning')
        setMessage('Point the camera at the barcode')

        const tick = async () => {
          if (stopped) return
          if (v.readyState >= 2) {
            try {
              const codes = await detector.detect(v)
              const hit = codes.map((c) => c.rawValue).find(isBarcode)
              if (hit && !stopped) return finish(hit)
            } catch {
              // A frame that can't be decoded; keep going.
            }
          }
          timer = window.setTimeout(tick, 120)
        }
        void tick()
      } catch (e) {
        const name = (e as Error).name
        setStatus('error')
        setMessage(
          name === 'NotAllowedError'
            ? 'Camera access is blocked. Allow it when iOS asks (or in iPhone Settings), or type the number below.'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'No camera found. Type the barcode number below.'
              : 'Couldn’t start the camera. Type the barcode number below.',
        )
      }
    }
    void start()

    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      document.body.style.overflow = prevOverflow
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start once per mount
  }, [])

  const toggleTorch = async () => {
    const next = !torch
    try {
      await track.current?.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] })
      setTorch(next)
    } catch {
      setTorch(null)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const code = typed.replace(/\D/g, '')
    if (isBarcode(code)) finish(code)
  }
  const typedValid = isBarcode(typed.replace(/\D/g, ''))

  return (
    <div role="dialog" aria-modal="true" aria-label="Scan a barcode" className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-cover" />
        {/* Viewfinder */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="h-40 w-[78%] max-w-sm rounded-2xl bg-white/5 ring-2 ring-lime-400" />
        </div>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <button onClick={onClose} aria-label="Close scanner" className="grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white">
            <X size={22} />
          </button>
          {torch !== null && (
            <button
              onClick={toggleTorch}
              aria-label={torch ? 'Turn off the light' : 'Turn on the light'}
              aria-pressed={torch}
              className={`grid h-11 w-11 place-items-center rounded-full ${torch ? 'bg-lime-400 text-neutral-950' : 'bg-black/60 text-white'}`}
            >
              {torch ? <FlashlightOff size={20} /> : <Flashlight size={20} />}
            </button>
          )}
        </div>
        <p
          role="status"
          className={`absolute inset-x-4 bottom-4 rounded-xl px-3 py-2 text-center text-sm ${
            status === 'error' ? 'bg-rose-500/90 text-white' : 'bg-black/60 text-neutral-100'
          }`}
        >
          {message}
        </p>
      </div>
      <form onSubmit={submit} className="flex gap-2 bg-neutral-950 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          placeholder="Or type the barcode number"
          aria-label="Barcode number"
          className="h-12 min-w-0 flex-1 rounded-xl bg-neutral-800 px-3 text-base tracking-wider outline-none focus:ring-2 focus:ring-lime-400"
        />
        <button
          type="submit"
          disabled={!typedValid}
          className="h-12 rounded-xl bg-lime-400 px-4 font-semibold text-neutral-950 disabled:opacity-40"
        >
          Look up
        </button>
      </form>
    </div>
  )
}
