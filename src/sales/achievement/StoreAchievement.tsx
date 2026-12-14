import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck } from 'lucide-react'
import MonthlyChart, { type MonthPoint } from '../MonthlyChart'
import {
  currentMonth,
  daysInMonth,
  financialYearLabel,
  financialYearMonths,
  financialYearOf,
  longMonthLabel,
  monthEnd,
  monthStart,
  weekLabel,
  weeksInMonth,
} from '../months'
import { listOrdersBetween } from '../orders/api'
import { formatDate, formatMoney, todayIso } from '../orders/format'
import type { Order } from '../orders/types'
import StatTiles from '../StatTiles'
import { formatPercent, salesStats, type SalesStats } from '../stats'
import TargetMeter from '../TargetMeter'
import { smallButtonClass } from '../ui'
import StoreTargetsDialog from './StoreTargetsDialog'
import { afterOpening, listOpeningBalances, storeOpening, type OpeningBalance } from '../openingBalances'
import { listStoreTargets, storeTargetMonth, type StoreTarget } from './storeTargetsApi'

// Store achievement (CLAUDE.md section 10a): every consultant's sales added up for the
// financial year, against the store target, broken down by month and then by week.
// Online sales are in every count but not in the sales value measured against the budget.
// When the year has an official opening balance, the year's sales value is that balance plus store sales
// logged after its cut-off date; the counts, chart and weeks show logged sales only.

const thClass = 'px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--text)]/60 whitespace-nowrap'
const tdClass = 'px-3 py-2 whitespace-nowrap tabular-nums'

function defaultMonth(startYear: number): string {
  const months = financialYearMonths(startYear)
  return months.includes(currentMonth()) ? currentMonth() : months[0]
}

// How much of the target should have been reached by today, counting days into the current month.
function targetToDate(months: string[], targetFor: (month: string) => number | null, today: string): number {
  let cents = 0
  for (const month of months) {
    const target = targetFor(month) ?? 0
    if (monthEnd(month) < today) cents += Math.round(target * 100)
    else if (monthStart(month) <= today) cents += Math.round((target * 100 * Number(today.slice(8))) / daysInMonth(month))
  }
  return cents / 100
}

// Online sales value, shown apart because it does not count towards the store budget.
function OnlineNote({ stats }: { stats: SalesStats }) {
  const online = stats.salesValue - stats.storeSalesValue
  if (online === 0) return null
  return <div className="mt-1 text-sm text-[var(--text)]/70">Plus {formatMoney(online)} online, not counted towards the store budget.</div>
}

function inRange(order: Order, from: string, to: string): boolean {
  return order.sale_date >= from && order.sale_date <= to
}

export default function StoreAchievement() {
  const [startYear, setStartYear] = useState(() => financialYearOf(currentMonth()))
  const [selectedMonth, setSelectedMonth] = useState(() => defaultMonth(financialYearOf(currentMonth())))
  const [orders, setOrders] = useState<Order[]>([])
  const [targets, setTargets] = useState<StoreTarget[]>([])
  const [balances, setBalances] = useState<OpeningBalance[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  // Which financial year the data on screen belongs to; loading until it matches.
  const [loadedYear, setLoadedYear] = useState<number | null>(null)
  const [editingTargets, setEditingTargets] = useState(false)

  const months = useMemo(() => financialYearMonths(startYear), [startYear])
  const loading = loadedYear !== startYear
  const isCurrentYear = startYear === financialYearOf(currentMonth())

  useEffect(() => {
    let ignore = false
    Promise.all([
      listOrdersBetween(monthStart(months[0]), monthEnd(months[11])),
      listStoreTargets(startYear),
      listOpeningBalances(startYear),
    ])
      .then(([loadedOrders, loadedTargets, loadedBalances]) => {
        if (ignore) return
        setOrders(loadedOrders)
        setTargets(loadedTargets)
        setBalances(loadedBalances)
        setLoadError(null)
        setLoadedYear(startYear)
      })
      .catch((err) => !ignore && setLoadError(err instanceof Error ? err.message : 'Could not load store sales.'))
    return () => {
      ignore = true
    }
  }, [startYear, months])

  const changeYear = (year: number) => {
    setStartYear(year)
    setSelectedMonth(defaultMonth(year))
  }

  const targetFor = useMemo(() => {
    const byMonth = new Map(targets.map((t) => [storeTargetMonth(t), Number(t.target_value)]))
    return (month: string) => byMonth.get(month) ?? null
  }, [targets])

  const yearStats = useMemo(() => salesStats(orders), [orders])
  const opening = useMemo(() => storeOpening(balances), [balances])
  // What counts towards the year's sales value: the opening balance plus logged sales after it.
  const countedStats = useMemo(() => salesStats(afterOpening(orders, opening)), [orders, opening])
  const yearSales = (opening?.amount ?? 0) + countedStats.storeSalesValue
  const hasTargets = targets.length > 0
  const yearTarget = months.reduce((sum, m) => sum + Math.round((targetFor(m) ?? 0) * 100), 0) / 100
  const expected = targetToDate(months, targetFor, todayIso())

  const points: MonthPoint[] = useMemo(
    () =>
      months.map((month) => ({
        month,
        sales: salesStats(orders.filter((o) => inRange(o, monthStart(month), monthEnd(month)))).storeSalesValue,
        target: targetFor(month),
      })),
    [months, orders, targetFor],
  )

  const monthTarget = targetFor(selectedMonth)
  const monthStats = salesStats(orders.filter((o) => inRange(o, monthStart(selectedMonth), monthEnd(selectedMonth))))
  const weeks = weeksInMonth(selectedMonth).map((week) => ({
    week,
    target: monthTarget === null ? null : (monthTarget * week.days) / daysInMonth(selectedMonth),
    stats: salesStats(orders.filter((o) => inRange(o, week.start, week.end))),
  }))

  const saveTargets = (saved: StoreTarget[]) => {
    const savedMonths = new Set(saved.map(storeTargetMonth))
    setTargets((list) => [...list.filter((t) => !savedMonths.has(storeTargetMonth(t))), ...saved])
    setEditingTargets(false)
  }

  return (
    <div className="w-full max-w-6xl text-left text-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="text-[var(--text)]/80">All consultants combined, by sale date. Online sales are counted but not towards the store budget.</div>
        <div className="flex items-center gap-2">
          <button className={smallButtonClass} onClick={() => changeYear(startYear - 1)} aria-label="Previous financial year">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-28 text-center font-semibold text-[var(--text-h)]">{financialYearLabel(startYear)}</span>
          <button className={smallButtonClass} onClick={() => changeYear(startYear + 1)} aria-label="Next financial year">
            <ChevronRight size={16} />
          </button>
          {!isCurrentYear && (
            <button className={smallButtonClass} onClick={() => changeYear(financialYearOf(currentMonth()))}>
              This year
            </button>
          )}
        </div>
      </div>

      {loadError ? (
        <div className="py-12 text-center text-red-400">Could not load store sales: {loadError}</div>
      ) : loading && loadedYear === null ? (
        <div className="py-12 text-center text-[var(--text)]/70">Loading...</div>
      ) : (
        <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <section className="rounded-xl border border-[var(--border)] p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60">
              Store sales value, {financialYearLabel(startYear)}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-4xl font-bold tabular-nums text-[var(--text-h)]">{formatMoney(yearSales)}</span>
              {hasTargets && <span className="text-[var(--text)]/70">of {formatMoney(yearTarget)} yearly target</span>}
            </div>
            {opening && (
              <div className="mt-1 text-sm text-[var(--text)]/70">
                Includes {formatMoney(opening.amount)} written up to {formatDate(opening.asOf)} (official figure), plus{' '}
                {formatMoney(countedStats.storeSalesValue)} logged since.
              </div>
            )}
            <OnlineNote stats={countedStats} />

            {hasTargets && yearTarget > 0 && (
              <div className="mt-4">
                <TargetMeter sales={yearSales} target={yearTarget} label="Progress to yearly target" />
              </div>
            )}

            {hasTargets && isCurrentYear && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-[var(--text)]/70">Target to date {formatMoney(expected)}.</span>
                {yearSales >= expected ? (
                  <span className="flex items-center gap-1 font-semibold text-emerald-400">
                    <CircleCheck size={14} /> Ahead by {formatMoney(yearSales - expected)}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 font-semibold text-orange-400">
                    <CircleAlert size={14} /> Behind by {formatMoney(expected - yearSales)}
                  </span>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center gap-3">
              {!hasTargets && <span className="text-[var(--text)]/70">No store target set for {financialYearLabel(startYear)}.</span>}
              <button className={smallButtonClass} onClick={() => setEditingTargets(true)}>
                {hasTargets ? 'Edit targets' : 'Set targets'}
              </button>
            </div>
          </section>

          <StatTiles stats={yearStats} />

          <MonthlyChart points={points} selected={selectedMonth} onSelect={setSelectedMonth} />

          <section className="rounded-xl border border-[var(--border)] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
              <div className="font-bold text-[var(--text-h)]">{longMonthLabel(selectedMonth)} by week</div>
              <div className="text-xs text-[var(--text)]/60">Pick a month on the chart above. Weeks run Monday to Sunday.</div>
            </div>
            <div className="text-[var(--text)]/80">
              {formatMoney(monthStats.storeSalesValue)} store sales
              {monthTarget !== null &&
                ` of ${formatMoney(monthTarget)} target${monthTarget > 0 ? ` (${formatPercent(monthStats.storeSalesValue / monthTarget)})` : ''}`}
            </div>
            <div className="mb-4">
              <OnlineNote stats={monthStats} />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-[var(--border)]">
                  <tr>
                    <th className={`${thClass} text-left`}>Week</th>
                    <th className={`${thClass} text-right`}>Target</th>
                    <th className={`${thClass} text-right`}>Store sales</th>
                    <th className={`${thClass} text-right`}>Of target</th>
                    <th className={`${thClass} text-right`}>Online</th>
                    <th className={`${thClass} text-right`}>Orders</th>
                    <th className={`${thClass} text-right`}>Sofa</th>
                    <th className={`${thClass} text-right`}>Dining Table</th>
                    <th className={`${thClass} text-right`}>Casegoods</th>
                    <th className={`${thClass} text-right`}>Guardsman Dining</th>
                    <th className={`${thClass} text-right`}>Guardsman Sofa</th>
                  </tr>
                </thead>
                <tbody>
                  {[...weeks.map((w) => ({ key: w.week.start, label: weekLabel(w.week), part: w.week.days < 7, ...w })), {
                    key: 'total',
                    label: 'Month total',
                    part: false,
                    target: monthTarget,
                    stats: monthStats,
                  }].map((row) => (
                    <tr
                      key={row.key}
                      className={`border-b border-[var(--border)] last:border-0 ${row.key === 'total' ? 'font-bold text-[var(--text-h)]' : ''}`}
                    >
                      <td className={`${tdClass} text-left`}>
                        {row.label}
                        {row.part && <span className="ml-1.5 text-xs font-normal text-[var(--text)]/50">part week</span>}
                      </td>
                      <td className={`${tdClass} text-right`}>{row.target === null ? 'Not set' : formatMoney(row.target)}</td>
                      <td className={`${tdClass} text-right`}>{formatMoney(row.stats.storeSalesValue)}</td>
                      <td className={`${tdClass} text-right`}>{row.target ? formatPercent(row.stats.storeSalesValue / row.target) : ''}</td>
                      <td className={`${tdClass} text-right`}>{formatMoney(row.stats.salesValue - row.stats.storeSalesValue)}</td>
                      <td className={`${tdClass} text-right`}>{row.stats.orders}</td>
                      <td className={`${tdClass} text-right`}>{row.stats.sofa}</td>
                      <td className={`${tdClass} text-right`}>{row.stats.diningTable}</td>
                      <td className={`${tdClass} text-right`}>{row.stats.casegoods}</td>
                      <td className={`${tdClass} text-right`}>{row.stats.guardsmanDining}</td>
                      <td className={`${tdClass} text-right`}>{row.stats.guardsmanSofa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {editingTargets && (
        <StoreTargetsDialog
          startYear={startYear}
          months={months}
          targetFor={targetFor}
          onSaved={saveTargets}
          onClose={() => setEditingTargets(false)}
        />
      )}
    </div>
  )
}
