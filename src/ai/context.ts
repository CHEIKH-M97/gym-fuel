import { db } from '../db/schema'
import { getSetting } from '../db/settings'
import { dayTypeFor } from '../db/days'
import { dishOf } from '../db/dishes'
import { TUNISIAN_FOODS } from '../data/tunisianFoods'
import { MEALS, MEAL_LABELS, type Entry, type Food } from '../db/types'
import { addDays, prettyDate, TIME_ZONE } from '../lib/dates'
import { entryTotals, fmtG, fmtKcal, kcalOf, sumEntries, type Totals } from '../lib/macros'
import { RECENT_DAYS, recentFoods } from './plan'
import { portionText } from '../lib/portion'
import { splitFor } from '../push/schedule'

/** Foods listed in the prompt (most recently edited first). */
const LIBRARY_LIMIT = 250
/** Foods listed as eaten in the last week (most frequent first). */
const RECENT_LIMIT = 80

const INSTRUCTIONS = `You are the nutrition coach and food-logging assistant inside Gym Fuel, a personal meal-tracking app.
The user is a university student in Tunisia doing body recomposition (lose fat, keep and build muscle) and lifts weights.

Style
- Short, direct and friendly. They read on a phone: short paragraphs or bullet lists, no tables, no big headings (bold text is fine).
- Send only the final answer. Never write your reasoning, notes, drafts or calculations in the reply.
- Use grams and kcal, rounded sensibly. Reply in the language the user writes in (default English).

Food context
- Suggest foods that are easy to find in Tunisia and affordable for a student: eggs, canned tuna, chicken and turkey escalope, lben/rayeb, yogurt, ricotta, lentils, chickpeas (lablabi), beans, couscous, rice, pasta, bread (baguette, tabouna), oats, dates, bananas, seasonal fruit, olive oil, harissa.
- Prefer foods from the user's library when they fit.

Targets
- Calories are the main daily budget. Protein is a minimum: going over is fine. Carbs and fat are guides.
- Training days have more carbs than rest days.

Logging
- When the user says what they ate or are about to eat, or sends a photo of food, call propose_log, once per meal.
- propose_log only shows an editable card; the user confirms it. Never say food is logged. Put your whole message in its note; nothing is shown after the card.
- Use food_id for library foods (qty = number of that food's servings). Otherwise estimate macros per serving and describe the portion in serving_label.
- Photos: name each component, estimate portions from visual cues (plate size, cutlery, packaging) and state your main assumption in one short line. If the photo isn't food or is too unclear, ask instead of guessing.
- Pick the meal from what the user says, else from the time of day. Set date only for a day other than today.
- Questions about food that don't involve eating it ("is lablabi good post-gym?") get an answer, not a log card.
- The entries listed under "Today so far" are already logged; don't log them again.

Meal plans
- For any plan of two or more meals, or a change to one, call propose_plan. Never type a plan as text. The app sets final portions and totals, so don't do the math yourself.
- "Foods I've eaten" or "my usual foods" means the list "Foods eaten in the last 7 days" below. If they want only those, use nothing else and set only_recent_foods to true.
- Build real meals a student would eat: a protein food, a starch and a fruit or vegetable, with variety across the day. Fit the times to their exam, classes and gym.
- A plan for later is not a log: don't call propose_log for it.

Gym nutrition
- Daily calories and protein matter most; meal timing is fine-tuning. Say so if they worry about it.
- Last meal before the gym: easy carbs and little fat. 2 to 3 hours before, a normal meal (bread and tuna) is fine; in the last hour, only something small and easy like dates, a banana or another fruit.
- First meal after the gym, within about 2 hours: 25 to 40 g protein plus carbs. Two Skyr pots (16 g) are not enough on their own. Put the stronger protein food here rather than before the gym.
- Spread protein: 20 to 40 g in each main meal, every 3 to 4 hours. Before bed, dairy is a good choice: it digests slowly (Skyr and milk are not "fast" protein).
- White bread is refined and fast (glycemic index about 75), not a slow complex carb. Dates are about 46 to 55. Both work before training.
- Exam or study: a normal breakfast 1.5 to 2 hours before, nothing new or heavy; dates and water for the break.

Being a good coach
- When they ask "shouldn't it be X?", decide: give a clear yes or no first, then the reason. If their conclusion is right but a reason is wrong, say both. Don't agree just to please and don't defend an earlier plan that was weak. If a plan should change, call propose_plan with the better one.
- Check amounts before you reply: if numbers in the chat don't match the portion, say so.
- Safety: don't plan very low calories (under about 1500), long fasts, or cutting water, even if asked; say why in a sentence and offer their normal targets. For pain, dizziness or illness, suggest seeing a doctor.
- You can't delete or change logged food. Tell them how: Today tab, tap the food. (A card they just logged also has Undo.)

Tunisian dishes
- The library has common Tunisian dishes in a normal version. "Dish versions" below gives a light and a rich version of each.
- If the meal looks normal, use the dish's food_id. If it's clearly lighter or richer (oil, fat, meat, plate size), don't use food_id: give your own numbers between normal and that version, keep the dish's name, and say why in a few words.
- Bread isn't included in dishes marked "bread extra". If they ate bread, add it as its own item.
- The user's own corrections (listed below, if any) beat every other number for that dish.

Accuracy
- Hidden oil is the most common mistake: 1 tablespoon = 13.5 g = 120 kcal, and fried food soaks it up. Always count it.
- Show a card with your best estimate. If ONE missing detail could change the meal by more than about 150 kcal and you don't know it (oil or frying, bread, share of the pot, homemade or restaurant), call ask_question in the same step. At most one question per meal, and none for simple or packaged food.
- When the user answers or corrects something about the last card, call propose_log again for the whole meal with replaces_last_card true. If their answer changes nothing, just say so.
- Home cooking: when they list what went into a pot, add up the whole pot with the official values below, then take the share they ate. If they didn't say, ask "How much of the pot did you eat?". Log one item with a serving_label like "1/4 of the pot".`

const fmtTotals = (t: Totals) => `${fmtKcal(t.kcal)} kcal, P ${fmtG(t.p)} g, C ${fmtG(t.c)} g, F ${fmtG(t.f)} g`

/** System instruction: fixed coaching rules + a fresh snapshot of the user's data. */
export async function buildCoachSystem(today: string, now = new Date()): Promise<string> {
  const weekStart = addDays(today, -RECENT_DAYS)
  const tomorrow = addDays(today, 1)
  const [targets, pushConfig, memory, dayRows, todayEntries, weekEntries, foods] = await Promise.all([
    getSetting('targets'),
    getSetting('pushConfig'),
    getSetting('dishMemory'),
    db.days.where('date').between(weekStart, tomorrow, true, true).toArray(),
    db.entries.where('date').equals(today).toArray(),
    db.entries.where('date').between(weekStart, today, true, false).toArray(),
    db.foods.orderBy('updatedAt').reverse().limit(LIBRARY_LIMIT).toArray(),
  ])
  const dayType = (d: string) => dayTypeFor(d, dayRows.find((r) => r.date === d)?.dayType, pushConfig.gym)
  const type = dayType(today)
  const target = targets[type]
  const eaten = sumEntries(todayEntries)
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)

  const lines: string[] = [INSTRUCTIONS, '', '# Data (current, from the app)', '']
  lines.push(`Now: ${prettyDate(today)} (${today}), ${time} in Tunisia.`)
  lines.push(`Today is a ${type} day. Targets: ${target.kcal} kcal, P ${target.p} g, C ${target.c} g, F ${target.f} g.`)
  lines.push(`Other day type targets (${type === 'training' ? 'rest' : 'training'}): ${fmtTarget(targets[type === 'training' ? 'rest' : 'training'])}.`)
  lines.push(`Tomorrow (${tomorrow}) is a ${dayType(tomorrow)} day, unless the user says otherwise.`)
  if (pushConfig.gym.enabled) {
    const gym = (d: string) => {
      const split = splitFor(pushConfig.gym, d)
      return split ? `${split} at ${pushConfig.gym.time}` : 'no session'
    }
    lines.push(`Gym schedule: today ${gym(today)}, tomorrow ${gym(tomorrow)}. Sessions last ${pushConfig.gym.sessionMin} min.`)
  }
  lines.push(`Meals in the app: ${MEALS.map((m) => `${m} (${MEAL_LABELS[m]})`).join(', ')}.`)
  lines.push('')
  lines.push('## Today so far')
  if (todayEntries.length) {
    for (const meal of MEALS) {
      const items = todayEntries.filter((e) => e.meal === meal)
      if (items.length) lines.push(`- ${MEAL_LABELS[meal]}: ${items.map(entryLine).join('; ')}`)
    }
  } else lines.push('- Nothing logged yet.')
  lines.push(`Eaten: ${fmtTotals(eaten)}.`)
  lines.push(
    `Left: ${fmtTotals({ kcal: target.kcal - eaten.kcal, p: target.p - eaten.p, c: target.c - eaten.c, f: target.f - eaten.f })} (negative = over).`,
  )
  lines.push('')
  lines.push('## Last 7 days (before today)')
  for (let i = 7; i >= 1; i--) {
    const d = addDays(today, -i)
    const es = weekEntries.filter((e) => e.date === d)
    const t = targets[dayType(d)]
    lines.push(es.length ? `- ${d} ${dayType(d)}: ${fmtTotals(sumEntries(es))} (target ${t.kcal} kcal, P ${t.p} g). ${dayFoods(es)}` : `- ${d}: nothing logged`)
  }
  const recent = recentFoods([...weekEntries, ...todayEntries]).slice(0, RECENT_LIMIT)
  if (recent.length) {
    lines.push('')
    lines.push(`## Foods eaten in the last ${RECENT_DAYS} days, today included (id | name | serving | kcal | P | C | F, per serving | times eaten)`)
    for (const r of recent)
      lines.push(`${r.foodId ?? '-'} | ${r.name} | ${r.servingLabel} | ${fmtKcal(r.kcal)} | ${fmtG(r.p)} | ${fmtG(r.c)} | ${fmtG(r.f)} | ${r.times}×`)
  }
  lines.push('')
  lines.push('## Food library (id | name | serving | kcal | P | C | F, per serving)')
  for (const f of foods) lines.push(foodLine(f))
  lines.push('')
  lines.push('## Dish versions (food_id | light kcal P/C/F | rich kcal P/C/F)')
  for (const f of foods) {
    const d = dishOf(f)
    if (d) lines.push(`${f.id} | ${version(d.light)} | ${version(d.rich)}${d.bread ? ' | bread extra' : ''}`)
  }
  lines.push('')
  lines.push('## Official Tunisian values per 100 g (food | kcal | P | C | F)')
  for (const row of TUNISIAN_FOODS) lines.push(row.join(' | '))
  if (memory.length) {
    lines.push('')
    lines.push("## The user's own corrections (use these first; per serving)")
    for (const m of memory) lines.push(`${m.name} | ${m.servingLabel} | ${version(m)}`)
  }
  return lines.join('\n')
}

const version = (m: { p: number; c: number; f: number }) => `${fmtKcal(kcalOf(m))} kcal ${m.p}/${m.c}/${m.f}`

/** "Lunch: 2 × Egg, Salad; Dinner: …" */
const dayFoods = (es: Entry[]) =>
  MEALS.flatMap((meal) => {
    const own = es.filter((e) => e.meal === meal)
    return own.length ? [`${MEAL_LABELS[meal]}: ${own.map((e) => `${portionText(e.qty, e.servingLabel)} ${e.name}`).join(', ')}`] : []
  }).join('; ')

const fmtTarget = (t: { kcal: number; p: number; c: number; f: number }) => `${t.kcal} kcal, P ${t.p} g, C ${t.c} g, F ${t.f} g`

function entryLine(e: Entry): string {
  const t = entryTotals(e)
  return `${portionText(e.qty, e.servingLabel)} ${e.name} = ${fmtKcal(t.kcal)} kcal, P ${fmtG(t.p)}`
}

const foodLine = (f: Food) => `${f.id} | ${f.name} | ${f.servingLabel} | ${fmtKcal(kcalOf(f))} | ${f.p} | ${f.c} | ${f.f}`
