import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck } from 'lucide-react'
import { listConsultants, type Consultant } from '../consultants/api'
import { addMonths, currentMonth, longMonthLabel, monthEnd, monthStart, quarterLabel, quarterMonths, shortMonthLabel } from '../months'
import { listOrdersBetween } from '../orders/api'
import { formatMoney } from '../orders/format'
import type { Order } from '../orders/types'
import { formatPercent, salesStats } from '../stats'
import TargetMeter from '../TargetMeter'
import { errorClass, inputClass, labelClass, smallButtonClass } from '../ui'
import { loadTargetInputs, saveShifts, saveWeights, shiftsMonth, type ConsultantShifts, type TargetSettings } from './api'
import { COMMISSION_TIERS, commission, formatRate, monthlyTarget, quarterTarget, weightedShifts, type TargetInputs } from './calc'

// Targets & Commission (CLAUDE.md section 10b): record each consultant's weekday and weekend
// shifts for a month, and see the calculated monthly and quarterly targets and commission tier.

const cardClass = 'rounded-xl border border-[var(--border)] p-5'

// Whole numbers only for shift counts.
function parseCount(text: string): number {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN
}

function parseWeight(text: string): number {
  return /^\d+(\.\d{1,2})?$/.test(text.trim()) ? Number(text.trim()) : NaN
}

export default function TargetsCommission() {
  const [month, setMonth] = useState(currentMonth)
  const [consultants, setConsultants] = useState<Consultant[]>([])
  const [inputs, setInputs] = useState<TargetInputs | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  // Which quarter's sales are on screen; loading until it matches.
  const [loadedQuarter, setLoadedQuarter] = useState<string | null>(null)

  const quarter = useMemo(() => quarterMonths(month), [month])
  const quarterKey = quarter[0]

  useEffect(() => {
    Promise.all([listConsultants(), loadTargetInputs()])
      .then(([loadedConsultants, loadedInputs]) => {
        setConsultants(loadedConsultants)
        setInputs(loadedInputs)
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Could not load targets.'))
  }, [])

  useEffect(() => {
    let ignore = false
    listOrdersBetween(monthStart(quarter[0]), monthEnd(quarter[2]))
      .then((loaded) => {
        if (ignore) return
        setOrders(loaded)
        setLoadedQuarter(quarterKey)
      })
      .catch((err) => !ignore && setLoadError(err instanceof Error ? err.message : 'Could not load sales.'))
    return () => {
      ignore = true
    }
  }, [quarter, quarterKey])

  const updateShifts = (saved: ConsultantShifts) =>
    setInputs((current) =>
      current && {
        ...current,
        shifts: [...current.shifts.filter((s) => !(s.consultant_id === saved.consultant_id && shiftsMonth(s) === shiftsMonth(saved))), saved],
      },
    )

  const updateSettings = (settings: TargetSettings) => setInputs((current) => current && { ...current, settings })

  if (loadError) return <div className="py-12 text-center text-sm text-red-400">Could not load targets: {loadError}</div>
  if (!inputs) return <div className="py-12 text-center text-sm text-[var(--text)]/70">Loading...</div>

  const storeTarget = inputs.storeTargets.get(month)
  const monthShifts = inputs.shifts.filter((s) => shiftsMonth(s) === month)
  const totalWeighted = monthShifts.reduce((sum, s) => sum + weightedShifts(s, inputs.settings), 0)

  return (
    <div className="w-full max-w-5xl text-left text-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-[var(--text)]/80">{quarterLabel(month)}</div>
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

      <div className="rounded-lg border border-orange-400/50 bg-orange-400/10 p-3 text-[var(--text-h)]">
        Placeholder formula. Each consultant's monthly target is the store's monthly target shared by weighted shifts, and
        commission is the highest tier reached times the whole quarter's sales. Both will be replaced with the exact formula.
      </div>

      <WeightsPanel key={inputs.settings.updated_at} settings={inputs.settings} onSaved={updateSettings} />

      <div className={cardClass}>
        <div className="font-bold text-[var(--text-h)]">Store, {longMonthLabel(month)}</div>
        <div className="mt-1 text-[var(--text)]/80">
          {storeTarget === undefined ? (
            <span className="flex items-center gap-1.5 text-orange-400">
              <CircleAlert size={14} /> No store target for this month.{' '}
              <Link to="/sales/store" className="font-semibold text-[var(--accent)]">
                Set it on Store Achievement
              </Link>
            </span>
          ) : (
            <>
              Store target {formatMoney(storeTarget)}, shared across {totalWeighted} weighted shifts.
            </>
          )}
        </div>
        <div className="mt-1 text-xs text-[var(--text)]/60">
          Commission tiers per quarter: {COMMISSION_TIERS.map((t) => `${formatPercent(t.reach)} of target earns ${formatRate(t.rate)}`).join(', ')}.
        </div>
      </div>

      {consultants.length === 0 ? (
        <div className="py-8 text-center text-[var(--text)]/70">
          No consultants yet.{' '}
          <Link to="/sales/consultants" className="font-semibold text-[var(--accent)]">
            Add consultants
          </Link>
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loadedQuarter !== quarterKey ? 'opacity-60' : ''}`}>
          {consultants.map((c) => (
            <ConsultantCard
              key={`${c.id}-${month}`}
              consultant={c}
              month={month}
              inputs={inputs}
              orders={orders.filter((o) => o.consultant_id === c.id)}
              onSaved={updateShifts}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function WeightsPanel({ settings, onSaved }: { settings: TargetSettings; onSaved: (settings: TargetSettings) => void }) {
  const [weekday, setWeekday] = useState(String(Number(settings.weekday_weight)))
  const [weekend, setWeekend] = useState(String(Number(settings.weekend_weight)))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const changed = Number(weekday) !== Number(settings.weekday_weight) || Number(weekend) !== Number(settings.weekend_weight)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const weekdayWeight = parseWeight(weekday)
    const weekendWeight = parseWeight(weekend)
    if (Number.isNaN(weekdayWeight) || Number.isNaN(weekendWeight)) {
      setError('Enter weights like 1 or 1.5.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveWeights(weekdayWeight, weekendWeight))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the weights.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} noValidate className={cardClass}>
      <div className="font-bold text-[var(--text-h)] mb-1">Shift weights</div>
      <div className="text-xs text-[var(--text)]/60 mb-3">How much one shift counts. Applies to every month.</div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className={labelClass}>Weekday shift</span>
          <input className={`${inputClass} w-28`} inputMode="decimal" value={weekday} onChange={(e) => setWeekday(e.target.value)} />
        </label>
        <label className="block">
          <span className={labelClass}>Weekend shift</span>
          <input className={`${inputClass} w-28`} inputMode="decimal" value={weekend} onChange={(e) => setWeekend(e.target.value)} />
        </label>
        <button type="submit" className={smallButtonClass} disabled={saving || !changed}>
          {saving ? 'Saving...' : 'Save weights'}
        </button>
      </div>
      {error && <div className={errorClass}>{error}</div>}
    </form>
  )
}

function ConsultantCard({
  consultant,
  month,
  inputs,
  orders,
  onSaved,
}: {
  consultant: Consultant
  month: string
  inputs: TargetInputs
  orders: Order[]
  onSaved: (shifts: ConsultantShifts) => void
}) {
  const recorded = inputs.shifts.find((s) => s.consultant_id === consultant.id && shiftsMonth(s) === month)
  const [weekday, setWeekday] = useState(recorded ? String(recorded.weekday_shifts) : '')
  const [weekend, setWeekend] = useState(recorded ? String(recorded.weekend_shifts) : '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const changed = weekday !== (recorded ? String(recorded.weekday_shifts) : '') || weekend !== (recorded ? String(recorded.weekend_shifts) : '')
  const target = monthlyTarget(inputs, consultant.id, month)
  const monthSales = salesStats(orders.filter((o) => o.sale_date.startsWith(month))).salesValue
  const quarter = quarterTarget(inputs, consultant.id, month)
  const quarterSales = salesStats(orders).salesValue
  const earned = commission(quarterSales, quarter.target)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const weekdayCount = parseCount(weekday || '0')
    const weekendCount = parseCount(weekend || '0')
    if (Number.isNaN(weekdayCount) || Number.isNaN(weekendCount)) {
      setError('Enter whole numbers of shifts.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveShifts(consultant.id, month, weekdayCount, weekendCount))
      setWeekday(String(weekdayCount))
      setWeekend(String(weekendCount))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the shifts.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <Link to={`/sales/consultants/${consultant.id}`} className="text-lg font-bold text-[var(--text-h)] hover:text-[var(--accent)]">
          {consultant.name}
        </Link>
        {recorded && <span className="text-xs text-[var(--text)]/60">{weightedShifts(recorded, inputs.settings)} weighted shifts</span>}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <form onSubmit={handleSave} noValidate>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60 mb-2">Shifts in {shortMonthLabel(month)}</div>
          <div className="flex items-end gap-2">
            <label className="block">
              <span className={labelClass}>Weekday</span>
              <input className={`${inputClass} w-20`} inputMode="numeric" value={weekday} onChange={(e) => setWeekday(e.target.value)} placeholder="0" />
            </label>
            <label className="block">
              <span className={labelClass}>Weekend</span>
              <input className={`${inputClass} w-20`} inputMode="numeric" value={weekend} onChange={(e) => setWeekend(e.target.value)} placeholder="0" />
            </label>
            <button type="submit" className={smallButtonClass} disabled={saving || !changed}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
          {!recorded && <div className="mt-1 text-xs text-orange-400">Shifts not recorded for this month.</div>}
          {error && <div className={errorClass}>{error}</div>}
        </form>

        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60 mb-2">Monthly target</div>
          {target === null ? (
            <div className="text-[var(--text)]/70">Needs shifts and a store target.</div>
          ) : (
            <>
              <div className="text-2xl font-bold tabular-nums text-[var(--text-h)]">{formatMoney(target)}</div>
              <div className="text-xs text-[var(--text)]/60">
                {formatMoney(monthSales)} sold{target > 0 && ` (${formatPercent(monthSales / target)})`}
              </div>
            </>
          )}
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60 mb-2">Quarter target</div>
          <div className="text-2xl font-bold tabular-nums text-[var(--text-h)]">{formatMoney(quarter.target)}</div>
          <div className="text-xs text-[var(--text)]/60">{formatMoney(quarterSales)} sold this quarter</div>
          {quarter.missing.length > 0 && (
            <div className="mt-1 text-xs text-orange-400">Missing target for {quarter.missing.map(shortMonthLabel).join(', ')}.</div>
          )}
        </div>
      </div>

      {quarter.target > 0 && (
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <TargetMeter sales={quarterSales} target={quarter.target} label={`${consultant.name} progress to quarter target`} />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {earned.tier ? (
              <span className="flex items-center gap-1 font-semibold text-emerald-400">
                <CircleCheck size={14} /> {formatPercent(earned.tier.reach)} tier reached: {formatRate(earned.tier.rate)} commission,{' '}
                {formatMoney(earned.amount)}
              </span>
            ) : (
              <span className="text-[var(--text)]/70">No commission tier reached yet.</span>
            )}
            {earned.next && (
              <span className="text-[var(--text)]/70">
                {formatMoney(quarter.target * earned.next.reach - quarterSales)} more to reach {formatPercent(earned.next.reach)} (
                {formatRate(earned.next.rate)})
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
