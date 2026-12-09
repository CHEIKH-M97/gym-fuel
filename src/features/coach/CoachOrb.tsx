interface Props {
  /** Diameter in px. */
  size: number
  /** Spins faster while the coach is thinking. */
  active?: boolean
  /** The large floating version on the welcome screen. */
  big?: boolean
}

/** The coach's avatar: a glowing orb with the app's lightning bolt. Decorative. */
export default function CoachOrb({ size, active = false, big = false }: Props) {
  return (
    <span
      aria-hidden
      className={`coach-orb ${active ? 'coach-orb-active' : ''} ${big ? 'coach-orb-big' : ''}`}
      style={{ width: size, height: size, fontSize: size / 3 }}
    >
      <svg viewBox="0 0 512 512">
        <path fill="#0a0a0a" d="M300 24 96 296h132l-36 192 224-288H284z" />
      </svg>
    </span>
  )
}
