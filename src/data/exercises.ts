export const MUSCLES = ['chest', 'shoulders', 'triceps', 'back', 'biceps', 'legs', 'abs'] as const
export type Muscle = (typeof MUSCLES)[number]

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  triceps: 'Triceps',
  back: 'Back',
  biceps: 'Biceps',
  legs: 'Legs',
  abs: 'Abs',
}

export const DAYS = ['push', 'pull', 'legs'] as const
export type GymDay = (typeof DAYS)[number]
export const DAY_LABELS: Record<GymDay, string> = { push: 'Push', pull: 'Pull', legs: 'Legs' }

export const EQUIPMENT = ['Barbell', 'Dumbbells', 'Cable', 'Machine'] as const
export type Equipment = (typeof EQUIPMENT)[number]

export interface Exercise {
  /** Also the file name of its video and picture in public/exercises. */
  id: string
  /** Number at the start of this exercise's file name in the Gym visual GIF set. Only used to match files the user adds. */
  gif: string
  name: string
  /** Category in the library. */
  muscle: Muscle
  day: GymDay
  equipment: Equipment
  /** Muscles doing most of the work, then the ones helping. */
  primary: string[]
  secondary: string[]
  /** Useful rep range. */
  reps: string
  /** What it is and why you'd do it. */
  purpose: string
  steps: string[]
  feel: string
  mistakes: { wrong: string; fix: string }[]
  safety?: string
  /** Ids from this list, or plain names for exercises not in it yet. */
  swaps: string[]
}

// Videos: wger.de by Goulart, CC BY-SA 4.0 (see public/exercises/CREDITS.md).
export const EXERCISES: Exercise[] = [
  {
    id: 'bench-press',
    gif: '0025',
    name: 'Barbell bench press',
    muscle: 'chest',
    day: 'push',
    equipment: 'Barbell',
    primary: ['Chest'],
    secondary: ['Triceps', 'Front shoulders'],
    reps: '6–10',
    purpose:
      'The classic chest builder. It lets you lift heavy and add weight in small jumps, so it works best as your first exercise on push day.',
    steps: [
      'Lie with your eyes under the bar and feet flat. Squeeze your shoulder blades back and down.',
      'Grip a bit wider than your shoulders, wrists stacked over your elbows.',
      'Lower the bar slowly to your mid-chest, elbows at about 45 to 70° from your body.',
      'Press up and slightly back, until your arms are straight over your shoulders.',
    ],
    feel: 'Across your chest, then your triceps near the top.',
    mistakes: [
      { wrong: 'Bouncing the bar off your chest', fix: 'Touch softly, then press.' },
      { wrong: 'Elbows flared straight out', fix: 'Tuck them a little to spare your shoulders.' },
      { wrong: 'Hips lifting off the bench', fix: 'Lower the weight and push your feet into the floor.' },
    ],
    safety: 'For heavy sets, use safety bars or ask someone to spot you.',
    swaps: ['incline-dumbbell-press', 'Dumbbell bench press', 'Machine chest press'],
  },
  {
    id: 'incline-dumbbell-press',
    gif: '0314',
    name: 'Incline dumbbell press',
    muscle: 'chest',
    day: 'push',
    equipment: 'Dumbbells',
    primary: ['Upper chest'],
    secondary: ['Front shoulders', 'Triceps'],
    reps: '8–12',
    purpose:
      'Builds the upper chest, which flat pressing works less. Dumbbells let you go deeper and stop your strong side from helping the weak one.',
    steps: [
      'Set the bench to about 30°. Sit with the dumbbells on your thighs, then kick them up as you lean back.',
      'Shoulder blades back and down, dumbbells beside your upper chest.',
      'Press up until your arms are straight above your upper chest.',
      'Lower for 2 to 3 seconds until you feel a stretch in your chest.',
    ],
    feel: 'High on your chest, just below your collarbones.',
    mistakes: [
      { wrong: 'Bench too steep', fix: 'Above 45° it becomes a shoulder press. Stay near 30°.' },
      { wrong: 'Cutting the rep short', fix: 'Go lighter and lower until you feel the stretch.' },
      { wrong: 'Banging the dumbbells at the top', fix: 'Stop just before they touch.' },
    ],
    swaps: ['bench-press', 'Incline barbell press', 'Low-to-high cable fly'],
  },
  {
    id: 'dumbbell-shoulder-press',
    gif: '0405',
    name: 'Dumbbell shoulder press',
    muscle: 'shoulders',
    day: 'push',
    equipment: 'Dumbbells',
    primary: ['Front shoulders', 'Side shoulders'],
    secondary: ['Triceps', 'Upper chest'],
    reps: '8–12',
    purpose:
      'The main strength builder for your shoulders. Sitting with back support keeps the work there instead of in your lower back.',
    steps: [
      'Set the backrest almost upright. Sit tall with your back against it and feet flat.',
      'Start with the dumbbells at ear height, elbows slightly in front of you.',
      'Press up until your arms are straight above your head.',
      'Lower slowly back to ear height.',
    ],
    feel: 'The front and sides of your shoulders.',
    mistakes: [
      { wrong: 'Arching your lower back', fix: 'Tighten your abs and keep your ribs down.' },
      { wrong: 'Elbows pulled far back', fix: 'Keep them slightly in front of your body.' },
      { wrong: 'Half reps', fix: 'Come down to at least ear height.' },
    ],
    safety: 'If it pinches your shoulder, turn your palms to face each other or go lighter.',
    swaps: ['Machine shoulder press', 'Barbell overhead press', 'lateral-raise'],
  },
  {
    id: 'lateral-raise',
    gif: '0334',
    name: 'Lateral raise',
    muscle: 'shoulders',
    day: 'push',
    equipment: 'Dumbbells',
    primary: ['Side shoulders'],
    secondary: ['Upper traps'],
    reps: '12–20',
    purpose:
      'Makes your shoulders look wider. Presses don’t work the side of the shoulder much, so this one is worth doing every push day.',
    steps: [
      'Stand tall with light dumbbells at your sides and elbows slightly bent.',
      'Raise your arms out to the sides, a little in front of your body. Lead with your elbows.',
      'Stop at shoulder height.',
      'Lower for 2 to 3 seconds. Don’t just let them drop.',
    ],
    feel: 'A burn on the outside of your shoulders.',
    mistakes: [
      { wrong: 'Swinging your body', fix: 'Too heavy. Go lighter and stay still.' },
      { wrong: 'Shrugging up', fix: 'Keep your neck long and push your hands outward.' },
      { wrong: 'Hands higher than elbows', fix: 'Lead with your elbows.' },
    ],
    swaps: ['Cable lateral raise', 'Machine lateral raise'],
  },
  {
    id: 'rope-pushdown',
    gif: '0200',
    name: 'Triceps rope pushdown',
    muscle: 'triceps',
    day: 'push',
    equipment: 'Cable',
    primary: ['Triceps'],
    secondary: ['Forearms'],
    reps: '10–15',
    purpose:
      'Triceps make up most of your upper arm, so they matter for arm size. The cable keeps them working through the whole movement.',
    steps: [
      'Hook a rope to the high pulley. Stand close, leaning slightly forward.',
      'Pin your elbows to your sides, hands at chest height.',
      'Push down until your arms are straight, and spread the rope at the bottom.',
      'Come up slowly until your forearms pass parallel to the floor.',
    ],
    feel: 'The back of your upper arms.',
    mistakes: [
      { wrong: 'Elbows drifting forward', fix: 'Only your forearms should move.' },
      { wrong: 'Pushing with your bodyweight', fix: 'Go lighter and stay still.' },
      { wrong: 'Stopping before straight arms', fix: 'Finish each rep and pause for a second.' },
    ],
    swaps: ['Straight-bar pushdown', 'Overhead cable extension', 'Dumbbell skullcrusher'],
  },
  {
    id: 'lat-pulldown',
    gif: '0198',
    name: 'Lat pulldown',
    muscle: 'back',
    day: 'pull',
    equipment: 'Cable',
    primary: ['Lats'],
    secondary: ['Biceps', 'Mid back', 'Rear shoulders'],
    reps: '8–12',
    purpose: 'Builds a wider back, the V shape. It’s the same movement as a pull-up, but you choose the weight.',
    steps: [
      'Set the thigh pad tight. Grip the bar a bit wider than your shoulders.',
      'Lean back slightly and lift your chest.',
      'Pull your elbows down toward your ribs until the bar reaches your upper chest.',
      'Let it rise slowly until your arms are straight and your lats stretch.',
    ],
    feel: 'The sides of your back, under your armpits.',
    mistakes: [
      { wrong: 'Leaning far back and swinging', fix: 'Lower the weight and keep your torso still.' },
      { wrong: 'Pulling with your hands', fix: 'Think “elbows to ribs”.' },
      { wrong: 'Pulling behind your neck', fix: 'Pull to the front. It’s kinder to your shoulders.' },
    ],
    swaps: ['Pull-up', 'Assisted pull-up machine', 'seated-cable-row'],
  },
  {
    id: 'seated-cable-row',
    gif: '0861',
    name: 'Seated cable row',
    muscle: 'back',
    day: 'pull',
    equipment: 'Cable',
    primary: ['Mid back', 'Lats'],
    secondary: ['Biceps', 'Rear shoulders'],
    reps: '8–12',
    purpose: 'Builds a thicker back and balances all the pressing you do on push day.',
    steps: [
      'Feet on the plate, knees slightly bent, back straight.',
      'Reach forward until your arms are straight, without rounding your lower back.',
      'Pull the handle to your belly button, elbows close to your body.',
      'Squeeze your shoulder blades for a second, then return slowly.',
    ],
    feel: 'Between your shoulder blades and down your sides.',
    mistakes: [
      { wrong: 'Rocking back and forth', fix: 'Only a small lean. Let your back do the work.' },
      { wrong: 'Rounding your lower back', fix: 'Chest up, and reach less far.' },
      { wrong: 'Shrugging your shoulders', fix: 'Keep them away from your ears.' },
    ],
    swaps: ['lat-pulldown', 'One-arm dumbbell row', 'Machine row'],
  },
  {
    id: 'hammer-curl',
    gif: '0313',
    name: 'Hammer curl',
    muscle: 'biceps',
    day: 'pull',
    equipment: 'Dumbbells',
    primary: ['Biceps', 'Brachialis'],
    secondary: ['Forearms'],
    reps: '8–12',
    purpose:
      'Thickens your arms. The thumbs-up grip also trains your forearms and the muscle under your biceps, and it’s easy on the wrists.',
    steps: [
      'Stand tall, dumbbells at your sides, palms facing each other.',
      'Keep your elbows next to your ribs.',
      'Curl up toward your shoulders, thumbs up the whole time.',
      'Lower for 2 to 3 seconds until your arms are straight.',
    ],
    feel: 'The front and outside of your upper arms, plus your forearms.',
    mistakes: [
      { wrong: 'Swinging your back', fix: 'Go lighter, or lean against a wall.' },
      { wrong: 'Elbows moving forward', fix: 'Keep them by your sides.' },
      { wrong: 'Dropping the weight fast', fix: 'The way down builds muscle too. Slow down.' },
    ],
    swaps: ['Dumbbell curl', 'Barbell curl', 'Rope hammer curl'],
  },
  {
    id: 'leg-press',
    gif: '0739',
    name: 'Leg press',
    muscle: 'legs',
    day: 'legs',
    equipment: 'Machine',
    primary: ['Quads', 'Glutes'],
    secondary: ['Hamstrings', 'Inner thighs'],
    reps: '8–15',
    purpose:
      'Trains your legs hard without balancing a bar on your back. Good after squats, or instead of them when your back is tired.',
    steps: [
      'Sit with your back and hips flat on the pad, feet shoulder-width in the middle of the plate.',
      'Adjust the seat so your knees start bent at about 90°.',
      'Push through your whole foot until your legs are almost straight.',
      'Come back slowly until you feel a deep bend, hips still on the pad.',
    ],
    feel: 'The front of your thighs and your glutes.',
    mistakes: [
      { wrong: 'Hips rolling off the pad', fix: 'Don’t go so deep.' },
      { wrong: 'Knees falling inward', fix: 'Push them out, in line with your toes.' },
      { wrong: 'Snapping your knees straight', fix: 'Stop just before they lock.' },
    ],
    swaps: ['Barbell squat', 'Hack squat', 'Dumbbell lunge'],
  },
  {
    id: 'romanian-deadlift',
    gif: '1459',
    name: 'Dumbbell Romanian deadlift',
    muscle: 'legs',
    day: 'legs',
    equipment: 'Dumbbells',
    primary: ['Hamstrings', 'Glutes'],
    secondary: ['Lower back', 'Grip'],
    reps: '8–12',
    purpose:
      'Balances squats and leg press: it trains the back of your legs, and teaches you to lift with your hips instead of your back.',
    steps: [
      'Stand tall, feet hip-width, dumbbells in front of your thighs. Bend your knees slightly.',
      'Push your hips straight back, as if closing a door with them.',
      'Slide the dumbbells down close to your legs, back flat, until your hamstrings stretch.',
      'Drive your hips forward to stand up, and squeeze your glutes.',
    ],
    feel: 'A strong stretch behind your thighs, then your glutes.',
    mistakes: [
      { wrong: 'Rounding your back', fix: 'Chest proud. Stop when your hips stop moving back.' },
      { wrong: 'Turning it into a squat', fix: 'Knees stay almost still. The hips move.' },
      { wrong: 'Weights far from your legs', fix: 'Keep them almost touching you.' },
    ],
    safety: 'Start light. If you feel it mostly in your lower back, stop and check your form.',
    swaps: ['Barbell Romanian deadlift', 'Lying leg curl', 'Hip thrust'],
  },
]

export const exerciseById = new Map(EXERCISES.map((e) => [e.id, e]))

export const exerciseVideo = (id: string) => `${import.meta.env.BASE_URL}exercises/${id}.mp4`
export const exercisePicture = (id: string) => `${import.meta.env.BASE_URL}exercises/${id}.webp`
