import { useLayoutEffect, useRef, useState } from 'react'

export interface Bar {
  key: string
  /** X-axis label; empty string = no label for this slot. */
  label: string
  value: number
  /** Per-slot target, drawn as a stepped line. */
  target: number
  /** Accessible description, e.g. "Sat 6 Dec: 2319 kcal of 2300". */
  description: string
}

interface Props {
  bars: Bar[]
  /** Tailwind fill classes for normal / selected bars. */
  fill: string
  fillSelected: string
  selectedKey: string | null
  onSelect: (key: string) => void
  height?: number
}

const AXIS_W = 36
const LABEL_H = 20
const TOP = 8

/** Round up to a clean axis maximum (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8 × 10^n); its half is clean too. */
function niceMax(v: number): number {
  if (v <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * pow >= v) return m * pow
  return 10 * pow
}

const fmtTick = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}K` : Math.round(n).toLocaleString('en-US'))

/**
 * Single-series column chart with a stepped target line. One y-axis, bars grow from a
 * shared baseline, ≤24px wide with a 4px rounded top. Tapping a column selects that day.
 */
export default function BarChart({ bars, fill, fillSelected, selectedKey, onSelect, height = 180 }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const plotW = Math.max(0, width - AXIS_W)
  const plotH = height - LABEL_H - TOP
  const yMax = niceMax(Math.max(...bars.map((b) => Math.max(b.value, b.target))) * 1.05)
  const y = (v: number) => TOP + plotH - (v / yMax) * plotH
  const slot = bars.length ? plotW / bars.length : 0
  const barW = Math.max(2, Math.min(24, slot - 2 /* 2px surface gap */, slot * 0.62))
  const ticks = [0, yMax / 2, yMax]

  // Stepped target line across the slots.
  const targetPath = bars
    .map((b, i) => {
      const x0 = AXIS_W + i * slot
      const ty = y(b.target)
      return `${i === 0 ? 'M' : 'L'}${x0},${ty} H${x0 + slot}`
    })
    .join(' ')

  return (
    <div ref={ref} className="w-full">
      <svg width={width} height={height} role="img" aria-label="Bar chart" className="block overflow-visible">
        {/* Selected-slot highlight, behind everything */}
        {bars.map((b, i) =>
          b.key === selectedKey ? (
            <rect
              key="sel"
              x={AXIS_W + i * slot + 1}
              y={TOP}
              width={slot - 2}
              height={plotH}
              rx={4}
              className="pointer-events-none fill-white/5"
            />
          ) : null,
        )}
        {/* Recessive hairline grid + tick labels */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} className="stroke-neutral-800" strokeWidth={1} />
            <text
              x={AXIS_W - 6}
              y={y(t)}
              dy="0.32em"
              textAnchor="end"
              className="fill-neutral-500 text-[10px] tabular-nums"
            >
              {fmtTick(t)}
            </text>
          </g>
        ))}

        {bars.map((b, i) => {
          const cx = AXIS_W + i * slot + slot / 2
          const top = y(b.value)
          const h = TOP + plotH - top
          const r = Math.min(4, barW / 2, h)
          const x = cx - barW / 2
          const base = TOP + plotH
          const selected = b.key === selectedKey
          // Rounded data-end (top), square at the baseline.
          const d =
            h > 0
              ? `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${base} Z`
              : ''
          return (
            <g key={b.key}>
              {d && <path d={d} className={selected ? fillSelected : fill} />}
              {b.label && (
                <text
                  x={cx}
                  y={height - 4}
                  textAnchor="middle"
                  className={`text-[10px] ${selected ? 'fill-neutral-100 font-semibold' : 'fill-neutral-500'}`}
                >
                  {b.label}
                </text>
              )}
            </g>
          )
        })}

        <path d={targetPath} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-neutral-300" />

        {/* Hit targets: the whole slot, taller and wider than the bar. */}
        {bars.map((b, i) => (
          <rect
            key={b.key}
            x={AXIS_W + i * slot}
            y={0}
            width={slot}
            height={height}
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label={b.description}
            aria-pressed={b.key === selectedKey}
            onClick={() => onSelect(b.key)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(b.key)}
            className="cursor-pointer outline-none focus-visible:stroke-neutral-400"
          />
        ))}

      </svg>
    </div>
  )
}
