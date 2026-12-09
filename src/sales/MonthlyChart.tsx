import { useState } from 'react'
import { longMonthLabel, shortMonthLabel } from './months'
import { formatMoney, formatMoneyShort } from './orders/format'
import { formatPercent } from './stats'

// Sales value per month as columns, with that month's target as a tick across the column.
// One measure on one axis, so target and sales share the same dollar scale.

export type MonthPoint = { month: string; sales: number; target: number | null }

// Validated against the dark surface (#1c140d): inside the lightness band, contrast >= 3:1.
const BAR_COLOR = '#c97a40'

// Rounds up to 1, 2 or 5 times a power of ten, so axis labels are round numbers.
function niceMax(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find((s) => value / power <= s) ?? 10
  return step * power
}

function describe(point: MonthPoint): string {
  const target =
    point.target === null
      ? 'no target set'
      : `target ${formatMoney(point.target)}${point.target > 0 ? ` (${formatPercent(point.sales / point.target)})` : ''}`
  return `${longMonthLabel(point.month)}: ${formatMoney(point.sales)} sold, ${target}`
}

export default function MonthlyChart({
  points,
  selected,
  onSelect,
}: {
  points: MonthPoint[]
  selected: string
  // When given, clicking a month (or Enter on it) selects it.
  onSelect?: (month: string) => void
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const max = niceMax(Math.max(1, ...points.map((p) => Math.max(p.sales, p.target ?? 0))))
  const ticks = [max, max / 2, 0]
  const readout = points[hovered ?? points.findIndex((p) => p.month === selected)]
  const pct = (value: number) => `${(value / max) * 100}%`

  return (
    <figure className="rounded-xl border border-[var(--border)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <figcaption className="font-bold text-[var(--text-h)]">Sales value by month</figcaption>
        <div className="flex items-center gap-4 text-xs text-[var(--text)]/70">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: BAR_COLOR }} /> Sales value
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-[var(--text-h)]" /> Target
          </span>
        </div>
      </div>
      <div className="text-xs text-[var(--text)]/70 mb-4 min-h-4" aria-live="polite">
        {readout && describe(readout)}
      </div>

      <div className="relative h-56 pl-14">
        {ticks.map((tick) => (
          <div key={tick} className="absolute left-14 right-0 border-t border-[var(--border)]/60" style={{ bottom: pct(tick) }}>
            <span className="absolute right-full mr-2 -translate-y-1/2 text-xs tabular-nums text-[var(--text)]/50">
              {formatMoneyShort(tick)}
            </span>
          </div>
        ))}
        <div className="absolute inset-0 left-14 flex">
          {points.map((point, i) => (
            <div
              key={point.month}
              tabIndex={0}
              role={onSelect ? 'button' : undefined}
              aria-label={describe(point)}
              aria-pressed={onSelect ? point.month === selected : undefined}
              className={`relative flex flex-1 min-w-0 h-full items-end justify-center outline-none focus-visible:bg-[var(--text)]/5 ${
                onSelect ? 'cursor-pointer' : ''
              } ${onSelect && point.month === selected ? 'bg-[var(--text)]/5' : ''}`}
              onClick={() => onSelect?.(point.month)}
              onKeyDown={(e) => {
                if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onSelect(point.month)
                }
              }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
            >
              <div
                className={`w-3/5 max-w-6 rounded-t-[4px] transition-opacity ${hovered !== null && hovered !== i ? 'opacity-60' : ''}`}
                style={{ height: pct(point.sales), background: BAR_COLOR }}
              />
              {point.target !== null && (
                <div className="absolute h-0.5 w-4/5 max-w-9 bg-[var(--text-h)]" style={{ bottom: pct(point.target) }} />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flex pl-14 mt-2">
        {points.map((point, i) => (
          <div
            key={point.month}
            className={`flex-1 min-w-0 text-center text-xs ${
              point.month === selected ? 'font-bold text-[var(--text-h)]' : 'text-[var(--text)]/60'
            } ${point.month !== selected && (points.length - 1 - i) % 2 === 1 ? 'max-sm:invisible' : ''}`}
          >
            {shortMonthLabel(point.month)}
          </div>
        ))}
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-[var(--text)]/70">Show as table</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left text-xs text-[var(--text)]/60">
              <th className="py-1 font-semibold">Month</th>
              <th className="py-1 font-semibold text-right">Sales value</th>
              <th className="py-1 font-semibold text-right">Target</th>
              <th className="py-1 font-semibold text-right">Of target</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.month} className="border-t border-[var(--border)]">
                <td className="py-1">{longMonthLabel(point.month)}</td>
                <td className="py-1 text-right tabular-nums">{formatMoney(point.sales)}</td>
                <td className="py-1 text-right tabular-nums">{point.target === null ? 'Not set' : formatMoney(point.target)}</td>
                <td className="py-1 text-right tabular-nums">
                  {point.target ? formatPercent(point.sales / point.target) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
