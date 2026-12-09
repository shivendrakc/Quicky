import { CircleCheck } from 'lucide-react'
import { formatMoney } from './orders/format'
import { formatPercent } from './stats'

// Same hue as the chart columns, validated for the dark surface.
const METER_COLOR = '#c97a40'

// Progress bar of sales against a target, with the percentage and what is left to go.
export default function TargetMeter({ sales, target, label }: { sales: number; target: number; label: string }) {
  const progress = target > 0 ? sales / target : 0
  const filled = Math.min(progress, 1) * 100

  return (
    <div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full"
        style={{ background: `${METER_COLOR}33` }}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(filled)}
      >
        <div className="h-full rounded-full" style={{ width: `${filled}%`, background: METER_COLOR }} />
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm text-[var(--text-h)]">
        <span className="font-semibold tabular-nums">{formatPercent(progress)} of target</span>
        {sales >= target ? (
          <span className="flex items-center gap-1 text-emerald-400">
            <CircleCheck size={14} /> Target met
          </span>
        ) : (
          <span className="text-[var(--text)]/70">{formatMoney(target - sales)} to go</span>
        )}
      </div>
    </div>
  )
}
