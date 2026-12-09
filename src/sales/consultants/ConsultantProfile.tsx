import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, currentMonth, longMonthLabel, monthEnd, monthStart, monthsEnding } from '../months'
import { listConsultantOrders } from '../orders/api'
import { formatMoney } from '../orders/format'
import type { Order } from '../orders/types'
import { salesStats } from '../stats'
import StatTiles from '../StatTiles'
import TargetMeter from '../TargetMeter'
import { smallButtonClass } from '../ui'
import { getConsultant, type Consultant } from './api'
import MonthlyChart, { type MonthPoint } from '../MonthlyChart'
import { loadTargetInputs } from '../targets/api'
import { monthlyTarget, type TargetInputs } from '../targets/calc'

// Consultant profile (CLAUDE.md section 10, page 1): one person's month against their calculated target (section 10b),
// their category and Guardsman counts, and the last 12 months.

const CHART_MONTHS = 12

export default function ConsultantProfile() {
  const consultantId = Number(useParams().id)
  const [month, setMonth] = useState(currentMonth)
  const [consultant, setConsultant] = useState<Consultant | null>(null)
  const [targetInputs, setTargetInputs] = useState<TargetInputs | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  // Which consultant and month the data on screen belongs to; loading until it matches.
  const [loadedKey, setLoadedKey] = useState<string | null>(null)

  const chartMonths = useMemo(() => monthsEnding(month, CHART_MONTHS), [month])
  const requestKey = `${consultantId}-${month}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    let ignore = false
    Promise.all([
      getConsultant(consultantId),
      loadTargetInputs(),
      listConsultantOrders(consultantId, monthStart(chartMonths[0]), monthEnd(month)),
    ])
      .then(([loadedConsultant, loadedInputs, loadedOrders]) => {
        if (ignore) return
        setConsultant(loadedConsultant)
        setTargetInputs(loadedInputs)
        setOrders(loadedOrders)
        setLoadError(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => !ignore && setLoadError(err instanceof Error ? err.message : 'Could not load this consultant.'))
    return () => {
      ignore = true
    }
  }, [consultantId, month, chartMonths, requestKey])

  const targetFor = useMemo(
    () => (key: string) => (targetInputs ? monthlyTarget(targetInputs, consultantId, key) : null),
    [targetInputs, consultantId],
  )

  const stats = useMemo(() => salesStats(orders.filter((o) => o.sale_date.startsWith(month))), [orders, month])

  const points: MonthPoint[] = useMemo(
    () =>
      chartMonths.map((key) => ({
        month: key,
        sales: salesStats(orders.filter((o) => o.sale_date.startsWith(key))).salesValue,
        target: targetFor(key),
      })),
    [chartMonths, orders, targetFor],
  )

  if (loadError) {
    return (
      <div className="w-full text-left text-sm">
        <BackLink />
        <p className="py-12 text-center text-red-400">Could not load this consultant: {loadError}</p>
      </div>
    )
  }

  return (
    <div className="w-full max-w-5xl text-left text-sm">
      <BackLink />

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="text-2xl font-bold text-[var(--text-h)]">{consultant?.name ?? ' '}</div>
        <div className="flex items-center gap-2">
          <button className={smallButtonClass} onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-36 text-center font-semibold text-[var(--text-h)]">{longMonthLabel(month)}</span>
          <button className={smallButtonClass} onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month">
            <ChevronRight size={16} />
          </button>
          {month !== currentMonth() && (
            <button className={smallButtonClass} onClick={() => setMonth(currentMonth())}>
              This month
            </button>
          )}
        </div>
      </div>

      {loading && !consultant ? (
        <p className="py-12 text-center text-[var(--text)]/70">Loading...</p>
      ) : (
        <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <TargetPanel sales={stats.salesValue} target={targetFor(month)} />

          <StatTiles stats={stats} />

          <MonthlyChart points={points} selected={month} />
        </div>
      )}
    </div>
  )
}

function BackLink() {
  return (
    <Link to="/sales/consultants" className="inline-flex items-center gap-1.5 mb-4 text-xs font-semibold text-[var(--text)]/70 hover:text-[var(--text-h)]">
      <ArrowLeft size={14} /> Consultants
    </Link>
  )
}

// Sales value for the month against the calculated target. Targets come from shifts on the
// Targets & Commission page, so they are not edited here.
function TargetPanel({ sales, target }: { sales: number; target: number | null }) {
  return (
    <section className="rounded-xl border border-[var(--border)] p-5">
      <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60">Sales value</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-4xl font-bold tabular-nums text-[var(--text-h)]">{formatMoney(sales)}</span>
        {target !== null && <span className="text-[var(--text)]/70">of {formatMoney(target)} target</span>}
      </div>

      {target !== null && target > 0 && (
        <div className="mt-4">
          <TargetMeter sales={sales} target={target} label="Progress to target" />
        </div>
      )}

      {target === null && (
        <div className="mt-4 text-[var(--text)]/70">
          No target for this month yet. It is calculated from shifts and the store target on{' '}
          <Link to="/sales/targets" className="font-semibold text-[var(--accent)]">
            Targets &amp; Commission
          </Link>
          .
        </div>
      )}
    </section>
  )
}
