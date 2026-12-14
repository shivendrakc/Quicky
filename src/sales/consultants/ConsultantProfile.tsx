import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, currentMonth, financialYearLabel, financialYearMonths, financialYearOf, longMonthLabel, monthEnd, monthStart, monthsEnding } from '../months'
import { listConsultantOrders } from '../orders/api'
import { formatDate, formatMoney } from '../orders/format'
import type { Order } from '../orders/types'
import { salesStats } from '../stats'
import StatTiles from '../StatTiles'
import TargetMeter from '../TargetMeter'
import { smallButtonClass } from '../ui'
import { getConsultant, type Consultant } from './api'
import MonthlyChart, { type MonthPoint } from '../MonthlyChart'
import { loadTargetInputs } from '../targets/api'
import { monthlyTarget, type TargetInputs } from '../targets/calc'
import { afterOpening, consultantOpening, listOpeningBalances, type Opening } from '../openingBalances'

// Consultant profile (CLAUDE.md section 10, page 1): one person's month against their calculated target (section 10b),
// their category and Guardsman counts, the last 12 months, and their financial year to date (including the
// official opening balance, when there is one).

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
        <div className="text-2xl font-bold text-[var(--text-h)]">
          {consultant?.name ?? ' '}
          {consultant?.code && <span className="ml-2 text-base font-semibold text-[var(--text)]/60">{consultant.code}</span>}
          {consultant && !consultant.active && (
            <span className="ml-2 text-base font-semibold text-[var(--text)]/60">
              {consultant.is_others ? '(consultants who have left)' : '(left)'}
            </span>
          )}
        </div>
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

          <YearToDatePanel consultantId={consultantId} startYear={financialYearOf(month)} />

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

type YearToDate = { opening: Opening | null; logged: number }

// The financial year of the selected month: the official opening balance up to its cut-off date,
// plus every sale logged in the app after it (all channels; credit goes to the consultant).
function YearToDatePanel({ consultantId, startYear }: { consultantId: number; startYear: number }) {
  const key = `${consultantId}-${startYear}`
  const [data, setData] = useState<{ key: string; value: YearToDate } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    const months = financialYearMonths(startYear)
    Promise.all([listOpeningBalances(startYear), listConsultantOrders(consultantId, monthStart(months[0]), monthEnd(months[11]))])
      .then(([balances, orders]) => {
        if (ignore) return
        const opening = consultantOpening(balances, consultantId)
        setData({ key, value: { opening, logged: salesStats(afterOpening(orders, opening)).salesValue } })
        setError(null)
      })
      .catch((err) => !ignore && setError(err instanceof Error ? err.message : 'Could not load the year.'))
    return () => {
      ignore = true
    }
  }, [consultantId, startYear, key])

  const value = data?.value
  return (
    <section className={`rounded-xl border border-[var(--border)] p-5 transition-opacity ${data?.key !== key ? 'opacity-60' : ''}`}>
      <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60">{financialYearLabel(startYear)} to date</div>
      {error ? (
        <div className="mt-1 text-red-400">Could not load the year: {error}</div>
      ) : !value ? (
        <div className="mt-1 text-[var(--text)]/70">Loading...</div>
      ) : (
        <>
          <div className="mt-1 text-3xl font-bold tabular-nums text-[var(--text-h)]">
            {formatMoney((value.opening?.amount ?? 0) + value.logged)}
          </div>
          <div className="mt-1 text-[var(--text)]/70">
            {value.opening
              ? `${formatMoney(value.opening.amount)} written up to ${formatDate(value.opening.asOf)} (official figure), plus ${formatMoney(value.logged)} logged since.`
              : 'From sales logged in the app.'}
          </div>
        </>
      )}
    </section>
  )
}
