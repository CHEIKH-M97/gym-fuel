import rowsJson from './exerciseLibrary.json?raw'
import { EQUIPMENT, GUIDES, type Equipment, type Exercise, type GymDay, type Muscle } from './exercises'
import { PICKS } from './picks'

// Every exercise: the full guides (exercises.ts), the hand-picked ones (picks.ts), then the rest of the library.
// Big (about 670 KB), so only the Gym screens import it.

type Row = [gif: string, name: string, target: string, equipment: Equipment, others: string[], steps: string[], stretch: 0 | 1]

/** Library muscle → category, and why you'd train it. */
const TARGETS: Record<string, [Muscle, string]> = {
  Chest: ['chest', 'Trains your chest, the main muscle for pushing.'],
  Serratus: ['chest', 'Trains the muscle over your ribs that keeps your shoulder blades steady.'],
  Lats: ['back', 'Trains your lats, the muscles that make your back look wide.'],
  'Upper back': ['back', 'Trains the middle of your back, which gives it thickness and balances your pressing.'],
  'Lower back': ['back', 'Trains your lower back, which supports almost every lift.'],
  Traps: ['back', 'Trains your traps, the muscles between your neck and shoulders.'],
  Neck: ['back', 'Works the muscles of your neck.'],
  Shoulders: ['shoulders', 'Trains your shoulders, for width and stronger pressing.'],
  Biceps: ['biceps', 'Trains your biceps, the front of your upper arm.'],
  Triceps: ['triceps', 'Trains your triceps, the back of your upper arm and most of its size.'],
  Forearms: ['forearms', 'Trains your forearms and grip.'],
  Quads: ['legs', 'Trains your quads, the front of your thighs.'],
  Glutes: ['legs', 'Trains your glutes, along with the rest of your legs.'],
  Hamstrings: ['legs', 'Trains your hamstrings, the back of your thighs.'],
  'Inner thighs': ['legs', 'Trains your inner thighs, which steady you when you squat.'],
  'Outer hips': ['legs', 'Trains the outside of your hips, which helps keep your knees in line.'],
  Calves: ['calves', 'Trains your calves.'],
  Abs: ['abs', 'Trains your abs and core.'],
  'Heart and lungs': ['cardio', 'Raises your heart rate and burns energy.'],
}

const EQUIPMENT_NOTES: Record<Equipment, string> = {
  Barbell: 'The bar lets you go heavy and add weight in small steps.',
  Dumbbells: 'With dumbbells, your strong side can’t help the weak one.',
  Cable: 'The cable keeps the muscle working the whole way.',
  Machine: 'The machine guides the movement, so it’s easy to learn.',
  'Smith machine': 'The bar runs on rails, so you don’t have to balance it.',
  Bodyweight: 'It uses your own bodyweight.',
  Kettlebell: 'The kettlebell also works your grip and balance.',
  Bands: 'The band gets harder as it stretches.',
  Other: '',
}

const DAY_OF: Partial<Record<Muscle, GymDay>> = {
  chest: 'push',
  shoulders: 'push',
  triceps: 'push',
  back: 'pull',
  biceps: 'pull',
  forearms: 'pull',
  legs: 'legs',
  calves: 'legs',
}

const rows = JSON.parse(rowsJson) as Row[]

function fromRow([gif, name, target, equipment, others, steps, stretch]: Row): Exercise {
  const pick = PICKS.get(gif)
  const [category, why] = TARGETS[target] ?? ['abs', '']
  const muscle = pick?.muscle ?? category
  // Rear-shoulder work belongs with pulling.
  const day = pick?.day ?? (muscle === 'shoulders' && /\brear\b|reverse fly/i.test(name) ? 'pull' : DAY_OF[muscle])
  const primary = pick?.primary ?? [target]
  return {
    id: gif,
    gif,
    name: pick?.name ?? name,
    muscle,
    day,
    equipment,
    primary,
    secondary: [...new Set([target, ...others])].filter((m) => !primary.includes(m)),
    reps: pick?.reps,
    purpose: pick?.purpose ?? (stretch ? `A stretch for your ${target.toLowerCase()}. Ease into it and don’t bounce.` : `${why} ${EQUIPMENT_NOTES[equipment]}`.trim()),
    steps,
    feel: pick?.feel,
    mistakes: pick?.mistakes.map(([wrong, fix]) => ({ wrong, fix })) ?? [],
    safety: pick?.safety,
    best: !!pick,
    stretch: !!stretch,
  }
}

const guided = new Set(GUIDES.map((g) => g.gif))
const fromRows = new Map(rows.filter((r) => !guided.has(r[0])).map((r) => [r[0], fromRow(r)]))
const inOrder = (first: boolean) => [...PICKS].flatMap(([gif, p]) => (!!p.first === first && fromRows.get(gif)) || [])
const rest = [...fromRows.values()]
  .filter((e) => !e.best)
  .sort(
    (a, b) =>
      Number(a.stretch ?? false) - Number(b.stretch ?? false) ||
      EQUIPMENT.indexOf(a.equipment) - EQUIPMENT.indexOf(b.equipment) ||
      a.name.localeCompare(b.name),
  )

/** All exercises, best ones first. */
export const LIBRARY: Exercise[] = [
  ...inOrder(true),
  ...GUIDES.map((g) => ({ ...g, best: true, video: true })),
  ...inOrder(false),
  ...rest,
]

export const exerciseById = new Map(LIBRARY.map((e) => [e.id, e]))
export const gifNumbers = new Set(LIBRARY.map((e) => e.gif))

/** Exercises that can replace this one: same muscle, preferably with other equipment. */
export function similarTo(e: Exercise, count = 4): Exercise[] {
  const score = (o: Exercise) => (o.best ? 4 : 0) + (o.primary[0] === e.primary[0] ? 3 : 0) + (o.equipment !== e.equipment ? 1 : 0)
  return LIBRARY.filter((o) => o.id !== e.id && o.muscle === e.muscle && !!o.stretch === !!e.stretch)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count)
}
