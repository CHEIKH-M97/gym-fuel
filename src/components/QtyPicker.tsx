import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { parseNum } from '../lib/parse'

const PRESETS = [0.5, 1, 1.5, 2, 3]

const round2 = (n: number) => Math.round(n * 100) / 100

interface Props {
  value: number
  onChange: (qty: number) => void
  /** Shown after the number, e.g. "× 1 egg". */
  unitLabel?: string
}

/** Quantity in servings: preset chips, −/+ steppers and free input. */
export default function QtyPicker({ value, onChange, unitLabel }: Props) {
  const [text, setText] = useState(String(value))

  // Keep the text field in sync when the value changes from chips/steppers
  // (adjusting state during render, see react.dev "You might not need an effect").
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (parseNum(text) !== value) setText(String(value))
  }

  const step = (delta: number) => onChange(Math.max(0.25, round2(value + delta)))

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          aria-label="Less"
          onClick={() => step(-0.5)}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-neutral-800 active:bg-neutral-700"
        >
          <Minus size={20} />
        </button>
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl bg-neutral-800 px-3">
          <input
            inputMode="decimal"
            aria-label="Quantity"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              const n = parseNum(e.target.value)
              if (Number.isFinite(n) && n > 0) onChange(round2(n))
            }}
            onFocus={(e) => e.target.select()}
            className="w-16 min-w-0 bg-transparent text-xl font-semibold outline-none"
          />
          {unitLabel && <span className="truncate text-sm text-neutral-400">× {unitLabel}</span>}
        </label>
        <button
          aria-label="More"
          onClick={() => step(0.5)}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-neutral-800 active:bg-neutral-700"
        >
          <Plus size={20} />
        </button>
      </div>
      <div className="flex gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`h-11 flex-1 rounded-xl text-sm font-semibold ${
              value === p ? 'bg-lime-400 text-neutral-950' : 'bg-neutral-800 text-neutral-200 active:bg-neutral-700'
            }`}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  )
}
