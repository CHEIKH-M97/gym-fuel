import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, Camera, ChevronRight, Plus, ScanBarcode, Search, X } from 'lucide-react'
import { db } from '../../db/schema'
import { MEALS, MEAL_LABELS, type Food, type MealTemplate, type MealType } from '../../db/types'
import { deleteEntries, logBread, logFood, logTemplate, useRecentFoods, type TemplateDraft } from '../../db/logging'
import { prettyDate, tunisHour } from '../../lib/dates'
import { mealForHour } from '../../lib/meals'
import { matches } from '../../lib/text'
import { useToday } from '../../lib/useToday'
import { useToast } from '../../lib/useToast'
import Page from '../../components/Page'
import MealPicker from '../../components/MealPicker'
import Toast from '../../components/Toast'
import FavoritesRow from '../favorites/FavoritesRow'
import TemplateEditSheet from '../favorites/TemplateEditSheet'
import FoodList from './FoodList'
import AddFoodSheet from './AddFoodSheet'
import FoodEditSheet, { type FoodEditTarget } from './FoodEditSheet'
import ScannerOverlay from '../barcode/ScannerOverlay'
import BarcodeFoodSheet from '../barcode/BarcodeFoodSheet'

const isMeal = (m: string | null): m is MealType => MEALS.includes(m as MealType)

export default function LogPage() {
  const today = useToday()
  // Optional ?date=YYYY-MM-DD&meal=lunch, used by History to add to a past day.
  const [params] = useSearchParams()
  const dateParam = params.get('date')
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today
  const mealParam = params.get('meal')
  const [meal, setMeal] = useState<MealType>(() => (isMeal(mealParam) ? mealParam : mealForHour(tunisHour())))
  // Follow ?meal= when it changes while the page is open.
  const [prevMealParam, setPrevMealParam] = useState(mealParam)
  if (mealParam !== prevMealParam) {
    setPrevMealParam(mealParam)
    if (isMeal(mealParam)) setMeal(mealParam)
  }

  const [query, setQuery] = useState('')
  const loadedFoods = useLiveQuery(
    async () => (await db.foods.toArray()).sort((a, b) => a.name.localeCompare(b.name)),
    [],
  )
  const foods = loadedFoods ?? []
  const foodsById = new Map(foods.map((f) => [f.id!, f]))
  // undefined while loading: the favorites row waits for data, otherwise scroll-snap
  // locks onto the "New favorite" card and keeps it in view once the cards appear.
  const templates = useLiveQuery(() => db.templates.orderBy('name').toArray(), [])
  const recent = useRecentFoods(today)
  const lastQty = new Map(recent.map((r) => [r.food.id!, r.lastQty]))

  const [adding, setAdding] = useState<Food | null>(null)
  const [editingFood, setEditingFood] = useState<FoodEditTarget | null>(null)
  const [editingTemplate, setEditingTemplate] = useState<TemplateDraft | null>(null)
  const [scanning, setScanning] = useState(false)
  const [newBarcode, setNewBarcode] = useState<string | null>(null)
  const { toast, show, dismiss } = useToast()

  const where = `${MEAL_LABELS[meal]}${date === today ? '' : ` · ${prettyDate(date)}`}`

  const addFood = async (food: Food, qty: number, bread: number) => {
    setAdding(null)
    const ids = await logFood(food, qty, meal, date)
    if (bread) ids.push(...(await logBread(bread, meal, date)))
    show(`Added ${food.name} × ${qty}${bread ? ' + bread' : ''} to ${where}`, () => deleteEntries(ids))
  }

  const addTemplate = async (t: MealTemplate) => {
    const ids = await logTemplate(t, meal, date)
    show(`Added ${t.name} to ${where}`, () => deleteEntries(ids))
  }

  // A barcode already in the library opens the quantity sheet straight away (works offline).
  const onScanned = async (code: string) => {
    setScanning(false)
    const known = await db.foods.where('barcode').equals(code).first()
    if (known) setAdding(known)
    else setNewBarcode(code)
  }

  const dishes = foods.filter((f) => f.dishId)
  const results = query.trim() ? foods.filter((f) => matches(f.name, query)) : []

  return (
    <Page
      title="Log"
      action={
        <button
          onClick={() => setEditingFood({})}
          className="flex h-10 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-sm font-semibold ring-1 ring-white/10 active:bg-neutral-800"
        >
          <Plus size={16} aria-hidden /> New food
        </button>
      }
    >
      {date !== today && (
        <p className="mb-3 flex items-center gap-2 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-300">
          <CalendarDays size={16} aria-hidden /> Adding to {prettyDate(date)}
        </p>
      )}

      <label className="mb-3 flex h-12 items-center gap-2 rounded-xl bg-neutral-900 px-3 ring-1 ring-white/5 focus-within:ring-lime-400">
        <Search size={18} className="text-neutral-500" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search foods"
          aria-label="Search foods"
          className="min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery('')} className="-mr-1 p-1 text-neutral-500">
            <X size={18} />
          </button>
        )}
        <button
          onClick={() => setScanning(true)}
          aria-label="Scan a barcode"
          className="-mr-2 grid h-10 w-10 place-items-center rounded-lg text-lime-400 active:bg-neutral-800"
        >
          <ScanBarcode size={22} />
        </button>
      </label>

      <div className="mb-5">
        <MealPicker value={meal} onChange={setMeal} variant="row" />
      </div>

      {query.trim() ? (
        <section>
          {results.length > 0 && (
            <FoodList foods={results} onSelect={setAdding} note={(f) => noteFor(lastQty.get(f.id!))} />
          )}
          <button
            onClick={() => setEditingFood({ name: capitalize(query.trim()) })}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-700 text-sm font-medium text-neutral-300"
          >
            <Plus size={18} aria-hidden /> Create “{query.trim()}”
          </button>
        </section>
      ) : (
        <>
          {date === today && (
            <Link
              to="/coach"
              className="mb-6 flex items-center gap-3 rounded-xl bg-neutral-900 px-4 py-3 ring-1 ring-white/5 active:bg-neutral-800"
            >
              <Camera size={20} className="shrink-0 text-lime-400" aria-hidden />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-semibold">Describe or snap a meal</span>
                <span className="block text-neutral-400">The coach estimates the macros for you to check</span>
              </span>
              <ChevronRight size={18} className="text-neutral-600" aria-hidden />
            </Link>
          )}
          <SectionTitle>Favorites</SectionTitle>
          <div className="mb-6 min-h-28">
            {templates && loadedFoods && <FavoritesRow
              templates={templates}
              foodsById={foodsById}
              onLog={addTemplate}
              onEdit={(t) => setEditingTemplate({ id: t.id, name: t.name, items: t.items, meal: t.meal })}
              onNew={() => setEditingTemplate({ name: '', items: [], meal })}
            />}
          </div>

          {recent.length > 0 && (
            <>
              <SectionTitle>Recent</SectionTitle>
              <div className="mb-6">
                <FoodList
                  foods={recent.map((r) => r.food)}
                  onSelect={setAdding}
                  note={(f) => noteFor(lastQty.get(f.id!))}
                />
              </div>
            </>
          )}

          {dishes.length > 0 && (
            <details className="group mb-6">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl bg-neutral-900 px-4 ring-1 ring-white/5 group-open:mb-2 [&::-webkit-details-marker]:hidden">
                <span className="flex-1 font-medium">🇹🇳 Tunisian dishes · {dishes.length}</span>
                <ChevronRight size={18} className="text-neutral-600 transition-transform group-open:rotate-90" aria-hidden />
              </summary>
              <FoodList foods={dishes} onSelect={setAdding} note={(f) => noteFor(lastQty.get(f.id!))} />
            </details>
          )}

          <SectionTitle>All foods · {foods.length}</SectionTitle>
          <FoodList foods={foods} onSelect={setAdding} />
        </>
      )}

      <AddFoodSheet
        food={adding}
        initialQty={adding ? (lastQty.get(adding.id!) ?? 1) : 1}
        meal={meal}
        onMealChange={setMeal}
        onAdd={addFood}
        onEditFood={(food) => {
          setAdding(null)
          setEditingFood({ food })
        }}
        onClose={() => setAdding(null)}
      />
      <FoodEditSheet
        target={editingFood}
        onClose={() => setEditingFood(null)}
        onSaved={(food, isNew) => {
          setEditingFood(null)
          setQuery('')
          // A brand-new food goes straight to the quantity sheet.
          if (isNew) setAdding(food)
          else show(`Saved ${food.name}`)
        }}
      />
      <TemplateEditSheet
        draft={editingTemplate}
        onClose={() => setEditingTemplate(null)}
        onSaved={(name) => show(`Saved favorite “${name}”`)}
      />
      <BarcodeFoodSheet
        code={newBarcode}
        onClose={() => setNewBarcode(null)}
        onSaved={(food) => {
          setNewBarcode(null)
          setAdding(food)
        }}
      />
      {scanning && <ScannerOverlay onCode={onScanned} onClose={() => setScanning(false)} />}
      <Toast toast={toast} onDismiss={dismiss} />
    </Page>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const noteFor = (qty: number | undefined) => (qty === undefined ? undefined : `last ×${qty}`)

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-400 uppercase">{children}</h2>
}
