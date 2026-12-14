import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Plus } from 'lucide-react'
import { addConsultant, consultantErrorMessage, consultantLabel, leftSuffix, listConsultants, type Consultant } from '../consultants/api'
import { addMonths, currentMonth, daysInMonth, longMonthLabel, monthEnd, monthStart, quarterLabel, quarterMonths, shortMonthLabel } from '../months'
import { listOrdersBetween } from '../orders/api'
import { formatMoney, parseMoney } from '../orders/format'
import type { Order } from '../orders/types'
import { formatPercent, salesStats } from '../stats'
import TargetMeter from '../TargetMeter'
import { saveStoreTargets } from '../achievement/storeTargetsApi'
import { Modal, errorClass, inputClass, labelClass, smallButtonClass } from '../ui'
import {
  dayCountsMonth,
  loadTargetInputs,
  resetDayCounts,
  saveDayCounts,
  saveSettings,
  saveShifts,
  shiftsMonth,
  type ConsultantShifts,
  type MonthDayCounts,
  type TargetSettings,
} from './api'
import {
  GUARDSMAN_BONUS,
  MONTHLY_RATE,
  STRETCH_TIERS,
  calendarDayCounts,
  dayCounts,
  formatRate,
  monthlyCommission,
  monthlyTarget,
  quarterTarget,
  shiftValues,
  stretchCommission,
  type TargetInputs,
} from './calc'

// Targets & Commission (CLAUDE.md section 10b): record each consultant's weekday and weekend shifts
// (and any loading) for a month, and see the calculated monthly and quarterly targets and commission.

const cardClass = 'rounded-xl border border-[var(--border)] p-5'
const headingClass = 'text-xs font-bold uppercase tracking-wider text-[var(--text)]/60 mb-2'

// Whole numbers only for shift and day counts.
function parseCount(text: string): number {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN
}

// A percentage typed as "7" or "7.5", returned as a share (0.07). Blank is 0.
function parsePercent(text: string): number {
  const t = text.trim()
  if (t === '') return 0
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) / 100 : NaN
}

function percentText(share: number): string {
  return String(Math.round(Number(share) * 10000) / 100)
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

// A save button that stands out while there are unsaved changes, and confirms once they are saved.
function SaveButton({ label, saving, changed, saved }: { label: string; saving: boolean; changed: boolean; saved: boolean }) {
  return (
    <>
      <button
        type="submit"
        className={`${smallButtonClass} ${changed ? 'border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent)]' : ''}`}
        disabled={saving || !changed}
      >
        {saving ? 'Saving...' : label}
      </button>
      {saved && !changed && !saving && (
        <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
          <CircleCheck size={13} /> Saved
        </span>
      )}
    </>
  )
}

export default function TargetsCommission() {
  const [month, setMonth] = useState(currentMonth)
  const [consultants, setConsultants] = useState<Consultant[]>([])
  const [inputs, setInputs] = useState<TargetInputs | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [addingPerson, setAddingPerson] = useState(false)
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
      .catch((err) => setLoadError(errorText(err, 'Could not load targets.')))
  }, [])

  useEffect(() => {
    let ignore = false
    listOrdersBetween(monthStart(quarter[0]), monthEnd(quarter[2]))
      .then((loaded) => {
        if (ignore) return
        setOrders(loaded)
        setLoadedQuarter(quarterKey)
      })
      .catch((err) => !ignore && setLoadError(errorText(err, 'Could not load sales.')))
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

  const updateStoreTarget = (forMonth: string, value: number) =>
    setInputs((current) => current && { ...current, storeTargets: new Map(current.storeTargets).set(forMonth, value) })

  const updateDayCounts = (forMonth: string, saved: MonthDayCounts | null) =>
    setInputs(
      (current) =>
        current && {
          ...current,
          dayCounts: [...current.dayCounts.filter((d) => dayCountsMonth(d) !== forMonth), ...(saved ? [saved] : [])],
        },
    )

  if (loadError) return <div className="py-12 text-center text-sm text-red-400">Could not load targets: {loadError}</div>
  if (!inputs) return <div className="py-12 text-center text-sm text-[var(--text)]/70">Loading...</div>

  // Consultants who have left only show for quarters where they still have sales or shifts.
  const shown = consultants.filter(
    (c) =>
      c.active ||
      orders.some((o) => o.consultant_id === c.id) ||
      inputs.shifts.some((s) => s.consultant_id === c.id && quarter.includes(shiftsMonth(s))),
  )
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

      <SettingsPanel settings={inputs.settings} onSaved={updateSettings} />

      <StorePanel
        key={month}
        month={month}
        inputs={inputs}
        consultants={shown}
        onDayCountsSaved={updateDayCounts}
        onStoreTargetSaved={updateStoreTarget}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-[var(--text-h)]">Consultants, {longMonthLabel(month)}</div>
        <button className={`${smallButtonClass} gap-1.5`} onClick={() => setAddingPerson(true)}>
          <Plus size={14} /> Add person
        </button>
      </div>

      {shown.length === 0 ? (
        <div className="py-8 text-center text-[var(--text)]/70">
          No consultants yet.{' '}
          <Link to="/sales/consultants" className="font-semibold text-[var(--accent)]">
            Add consultants
          </Link>
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loadedQuarter !== quarterKey ? 'opacity-60' : ''}`}>
          {shown.map((c) => (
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

      {addingPerson && (
        <AddPersonDialog
          month={month}
          hidden={consultants.filter((c) => !c.is_others && !shown.some((s) => s.id === c.id))}
          onAdded={(person, shifts) => {
            setConsultants((list) => (list.some((c) => c.id === person.id) ? list : [...list, person]))
            updateShifts(shifts)
            setAddingPerson(false)
          }}
          onClose={() => setAddingPerson(false)}
        />
      )}
    </div>
  )
}

// Adds someone to this month's list so their shifts can be recorded: a consultant who is not showing
// (for example one who has left), or a new person such as cover staff from another store. A new person
// is created as not active, so they are not offered on the sale form. Adding them saves a shift row
// with no shifts yet, which keeps them on the list for this quarter.
function AddPersonDialog({
  month,
  hidden,
  onAdded,
  onClose,
}: {
  month: string
  hidden: Consultant[]
  onAdded: (person: Consultant, shifts: ConsultantShifts) => void
  onClose: () => void
}) {
  const [choice, setChoice] = useState(hidden.length > 0 ? String(hidden[0].id) : 'new')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (choice === 'new' && (!name.trim() || !code.trim())) {
      setError('Enter a name and a code.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const person =
        choice === 'new'
          ? await addConsultant({ name: name.trim(), code: code.trim(), active: false })
          : hidden.find((c) => String(c.id) === choice)!
      onAdded(person, await saveShifts(person.id, month, { weekday_shifts: 0, weekend_shifts: 0, loading: 0 }))
    } catch (err) {
      setError(consultantErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal title={`Add a person to ${longMonthLabel(month)}`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <label className="block">
          <span className={labelClass}>Person</span>
          <select className={inputClass} value={choice} onChange={(e) => setChoice(e.target.value)}>
            {hidden.map((c) => (
              <option key={c.id} value={c.id}>
                {consultantLabel(c)}
                {leftSuffix(c)}
              </option>
            ))}
            <option value="new">New person (not on the list)</option>
          </select>
        </label>
        {choice === 'new' && (
          <div className="flex gap-3">
            <label className="block flex-1">
              <span className={labelClass}>Name</span>
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </label>
            <label className="block w-32">
              <span className={labelClass}>Code</span>
              <input className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} />
            </label>
          </div>
        )}
        <div className="text-xs text-[var(--text)]/60">
          {choice === 'new'
            ? 'They are added to the Consultants list as not active, so they are not offered on the sale form. Enter their shifts on their card after adding them.'
            : 'Enter their shifts on their card after adding them.'}
        </div>
        {error && <div className={errorClass}>{error}</div>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Adding...' : 'Add'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// Store-wide settings that apply to every month: the weekend ratio and the hurdle.
function SettingsPanel({ settings, onSaved }: { settings: TargetSettings; onSaved: (settings: TargetSettings) => void }) {
  const [ratio, setRatio] = useState(String(Number(settings.weekend_ratio)))
  const [hurdle, setHurdle] = useState(percentText(settings.hurdle))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const changed = Number(ratio) !== Number(settings.weekend_ratio) || hurdle !== percentText(settings.hurdle)
  const [saved, setSaved] = useState(false)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const weekendRatio = /^\d+(\.\d{1,2})?$/.test(ratio.trim()) ? Number(ratio.trim()) : NaN
    const hurdleShare = parsePercent(hurdle)
    if (Number.isNaN(weekendRatio) || weekendRatio <= 0) {
      setError('Enter a weekend ratio like 2.5.')
      return
    }
    if (Number.isNaN(hurdleShare)) {
      setError('Enter the hurdle as a percentage, like 7.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveSettings({ weekend_ratio: weekendRatio, hurdle: hurdleShare }))
      setSaved(true)
    } catch (err) {
      setError(errorText(err, 'Could not save the settings.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} noValidate className={cardClass}>
      <div className="font-bold text-[var(--text-h)] mb-1">Target settings</div>
      <div className="text-xs text-[var(--text)]/60 mb-3">
        Apply to every month. A weekend day counts as this many weekdays when the store target is split, and the hurdle is added to
        every individual target to cover B2B and telephone sales.
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className={labelClass}>Weekend day ratio</span>
          <input className={`${inputClass} w-28`} inputMode="decimal" value={ratio} onChange={(e) => setRatio(e.target.value)} />
        </label>
        <label className="block">
          <span className={labelClass}>Hurdle %</span>
          <input className={`${inputClass} w-28`} inputMode="decimal" value={hurdle} onChange={(e) => setHurdle(e.target.value)} />
        </label>
        <SaveButton label="Save settings" saving={saving} changed={changed} saved={saved} />
      </div>
      {error && <div className={errorClass}>{error}</div>}
    </form>
  )
}

// The month's store target and day counts (both editable), and what one shift of each kind is worth.
function StorePanel({
  month,
  inputs,
  consultants,
  onDayCountsSaved,
  onStoreTargetSaved,
}: {
  month: string
  inputs: TargetInputs
  consultants: Consultant[]
  onDayCountsSaved: (month: string, saved: MonthDayCounts | null) => void
  onStoreTargetSaved: (month: string, value: number) => void
}) {
  const days = dayCounts(inputs, month)
  const calendar = calendarDayCounts(month)
  const values = shiftValues(inputs, month)
  const teamTarget = consultants.reduce((sum, c) => sum + Math.round((monthlyTarget(inputs, c.id, month) ?? 0) * 100), 0) / 100

  const [weekday, setWeekday] = useState(String(days.weekday))
  const [weekend, setWeekend] = useState(String(days.weekend))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const changed = weekday !== String(days.weekday) || weekend !== String(days.weekend)

  const savedTarget = inputs.storeTargets.get(month)
  const [storeTarget, setStoreTarget] = useState(savedTarget === undefined ? '' : savedTarget.toFixed(2))
  const [targetError, setTargetError] = useState<string | null>(null)
  const [savingTarget, setSavingTarget] = useState(false)
  const targetChanged = storeTarget !== (savedTarget === undefined ? '' : savedTarget.toFixed(2))
  const [targetSaved, setTargetSaved] = useState(false)
  const [daysSaved, setDaysSaved] = useState(false)

  const handleSaveTarget = async (e: FormEvent) => {
    e.preventDefault()
    const value = parseMoney(storeTarget)
    if (!storeTarget.trim() || Number.isNaN(value)) {
      setTargetError('Enter an amount like 310000.')
      return
    }
    setSavingTarget(true)
    setTargetError(null)
    try {
      await saveStoreTargets({ [month]: value })
      onStoreTargetSaved(month, value)
      setStoreTarget(value.toFixed(2))
      setTargetSaved(true)
    } catch (err) {
      setTargetError(errorText(err, 'Could not save the store target.'))
    } finally {
      setSavingTarget(false)
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const weekdayDays = parseCount(weekday)
    const weekendDays = parseCount(weekend)
    if (Number.isNaN(weekdayDays) || Number.isNaN(weekendDays)) {
      setError('Enter whole numbers of days.')
      return
    }
    if (weekdayDays + weekendDays === 0 || weekdayDays + weekendDays > daysInMonth(month)) {
      setError(`The days must add up to between 1 and ${daysInMonth(month)}.`)
      return
    }
    setSaving(true)
    setError(null)
    try {
      onDayCountsSaved(month, await saveDayCounts(month, weekdayDays, weekendDays))
      setWeekday(String(weekdayDays))
      setWeekend(String(weekendDays))
      setDaysSaved(true)
    } catch (err) {
      setError(errorText(err, 'Could not save the days.'))
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    setSaving(true)
    setError(null)
    try {
      await resetDayCounts(month)
      onDayCountsSaved(month, null)
      setWeekday(String(calendar.weekday))
      setWeekend(String(calendar.weekend))
      setDaysSaved(true)
    } catch (err) {
      setError(errorText(err, 'Could not reset the days.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={cardClass}>
      <div className="font-bold text-[var(--text-h)]">Store, {longMonthLabel(month)}</div>

      <form onSubmit={handleSaveTarget} noValidate className="mt-3">
        <span className={labelClass}>Store target for {longMonthLabel(month)} (AUD)</span>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className={`${inputClass} w-40`}
            inputMode="decimal"
            value={storeTarget}
            onChange={(e) => setStoreTarget(e.target.value)}
            placeholder="0.00"
          />
          <SaveButton label="Save target" saving={savingTarget} changed={targetChanged} saved={targetSaved} />
          <Link to="/sales/store" className="text-xs font-semibold text-[var(--accent)]">
            Set the whole year on Store Achievement
          </Link>
        </div>
        {targetError && <div className={errorClass}>{targetError}</div>}
      </form>

      {!values ? (
        <div className="mt-2 flex items-center gap-1.5 text-orange-400">
          <CircleAlert size={14} /> No store target for this month yet. Targets are calculated once it is set.
        </div>
      ) : (
        <div className="mt-2 text-[var(--text)]/80">
          Store target {formatMoney(values.budget)}: {formatMoney(values.weekdayPool)} for weekdays and {formatMoney(values.weekendPool)} for
          weekend days. Individual targets add up to {formatMoney(teamTarget)}.
        </div>
      )}

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <form onSubmit={handleSave} noValidate>
          <div className={headingClass}>Days in {shortMonthLabel(month)}</div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className={labelClass}>Weekdays</span>
              <input className={`${inputClass} w-20`} inputMode="numeric" value={weekday} onChange={(e) => setWeekday(e.target.value)} />
            </label>
            <label className="block">
              <span className={labelClass}>Weekend days</span>
              <input className={`${inputClass} w-20`} inputMode="numeric" value={weekend} onChange={(e) => setWeekend(e.target.value)} />
            </label>
            <SaveButton label="Save days" saving={saving} changed={changed} saved={daysSaved} />
            {days.adjusted && (
              <button type="button" className={smallButtonClass} disabled={saving} onClick={handleReset}>
                Use calendar
              </button>
            )}
          </div>
          <div className="mt-1 text-xs text-[var(--text)]/60">
            {days.adjusted
              ? `Adjusted. The calendar has ${calendar.weekday} weekdays and ${calendar.weekend} weekend days.`
              : 'From the calendar (Mon to Fri, Sat and Sun). Adjust for public holidays.'}
          </div>
          {error && <div className={errorClass}>{error}</div>}
        </form>

        {values && (
          <div>
            <div className={headingClass}>Value of one shift</div>
            <div className="space-y-1 text-[var(--text)]/80">
              <div>
                Weekday:{' '}
                <span className="font-semibold text-[var(--text-h)]">
                  {values.perWeekdayShift === null ? 'no weekday shifts recorded' : formatMoney(values.perWeekdayShift)}
                </span>{' '}
                ({values.weekdayShifts} shifts)
              </div>
              <div>
                Weekend:{' '}
                <span className="font-semibold text-[var(--text-h)]">
                  {values.perWeekendShift === null ? 'no weekend shifts recorded' : formatMoney(values.perWeekendShift)}
                </span>{' '}
                ({values.weekendShifts} shifts)
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 text-xs text-[var(--text)]/60">
        Commission: {formatRate(MONTHLY_RATE)} of the month's sales when the monthly target is reached, plus {formatMoney(GUARDSMAN_BONUS)} per
        Guardsman sale (paid monthly). Quarterly stretch:{' '}
        {STRETCH_TIERS.map((t) => `${t.name} ${formatPercent(t.reach)} earns ${formatRate(t.rate)}`).join(', ')} of the quarter's sales, highest
        level only.
      </div>
    </div>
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
  const savedWeekday = recorded ? String(recorded.weekday_shifts) : ''
  const savedWeekend = recorded ? String(recorded.weekend_shifts) : ''
  const savedLoading = recorded && Number(recorded.loading) > 0 ? percentText(recorded.loading) : ''
  const [weekday, setWeekday] = useState(savedWeekday)
  const [weekend, setWeekend] = useState(savedWeekend)
  const [loading, setLoading] = useState(savedLoading)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const changed = weekday !== savedWeekday || weekend !== savedWeekend || loading !== savedLoading
  const [saved, setSaved] = useState(false)
  const target = monthlyTarget(inputs, consultant.id, month)
  const monthStats = salesStats(orders.filter((o) => o.sale_date.startsWith(month)))
  const guardsmanSales = monthStats.guardsmanDining + monthStats.guardsmanSofa
  const monthly = monthlyCommission(monthStats.salesValue, target, guardsmanSales)
  const quarter = quarterTarget(inputs, consultant.id, month)
  const quarterSales = salesStats(orders).salesValue
  const stretch = stretchCommission(quarterSales, quarter.target)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const weekdayCount = parseCount(weekday || '0')
    const weekendCount = parseCount(weekend || '0')
    const loadingShare = parsePercent(loading)
    if (Number.isNaN(weekdayCount) || Number.isNaN(weekendCount)) {
      setError('Enter whole numbers of shifts.')
      return
    }
    if (Number.isNaN(loadingShare)) {
      setError('Enter the loading as a percentage, like 20.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveShifts(consultant.id, month, { weekday_shifts: weekdayCount, weekend_shifts: weekendCount, loading: loadingShare }))
      setWeekday(String(weekdayCount))
      setWeekend(String(weekendCount))
      setLoading(loadingShare > 0 ? percentText(loadingShare) : '')
      setSaved(true)
    } catch (err) {
      setError(errorText(err, 'Could not save the shifts.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={cardClass}>
      <div className="mb-4">
        <Link to={`/sales/consultants/${consultant.id}`} className="text-lg font-bold text-[var(--text-h)] hover:text-[var(--accent)]">
          {consultant.name}
        </Link>
        {consultant.code && <span className="ml-2 text-[var(--text)]/60">{consultant.code}</span>}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <form onSubmit={handleSave} noValidate>
          <div className={headingClass}>Shifts in {shortMonthLabel(month)}</div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className={labelClass}>Weekday</span>
              <input className={`${inputClass} w-16`} inputMode="numeric" value={weekday} onChange={(e) => setWeekday(e.target.value)} placeholder="0" />
            </label>
            <label className="block">
              <span className={labelClass}>Weekend</span>
              <input className={`${inputClass} w-16`} inputMode="numeric" value={weekend} onChange={(e) => setWeekend(e.target.value)} placeholder="0" />
            </label>
            <label className="block">
              <span className={labelClass}>Loading %</span>
              <input className={`${inputClass} w-16`} inputMode="decimal" value={loading} onChange={(e) => setLoading(e.target.value)} placeholder="0" />
            </label>
            <SaveButton label="Save shifts" saving={saving} changed={changed} saved={saved} />
          </div>
          {!recorded && <div className="mt-1 text-xs text-orange-400">Shifts not recorded for this month.</div>}
          {error && <div className={errorClass}>{error}</div>}
        </form>

        <div>
          <div className={headingClass}>Monthly target</div>
          {target === null ? (
            <div className="text-[var(--text)]/70">Needs shifts and a store target.</div>
          ) : (
            <>
              <div className="text-2xl font-bold tabular-nums text-[var(--text-h)]">{formatMoney(target)}</div>
              <div className="text-xs text-[var(--text)]/60">
                {formatMoney(monthStats.salesValue)} sold{target > 0 && ` (${formatPercent(monthStats.salesValue / target)})`}
              </div>
            </>
          )}
          <div className="mt-2 space-y-0.5 text-xs">
            <div className={monthly.reached ? 'font-semibold text-emerald-400' : 'text-[var(--text)]/70'}>
              {monthly.reached
                ? `Target reached: ${formatRate(MONTHLY_RATE)} = ${formatMoney(monthly.sales)}`
                : target !== null && target > 0
                  ? `${formatMoney(target - monthStats.salesValue)} more for ${formatRate(MONTHLY_RATE)} commission`
                  : 'No monthly commission without a target.'}
            </div>
            <div className="text-[var(--text)]/70">
              Guardsman: {guardsmanSales} x {formatMoney(GUARDSMAN_BONUS)} = {formatMoney(monthly.guardsman)}
            </div>
            <div className="font-semibold text-[var(--text-h)]">Monthly commission {formatMoney(monthly.total)}</div>
          </div>
        </div>

        <div>
          <div className={headingClass}>Quarter target</div>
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
            {stretch.tier ? (
              <span className="flex items-center gap-1 font-semibold text-emerald-400">
                <CircleCheck size={14} /> {stretch.tier.name} ({formatPercent(stretch.tier.reach)}) reached: {formatRate(stretch.tier.rate)} of the
                quarter, {formatMoney(stretch.amount)}
              </span>
            ) : (
              <span className="text-[var(--text)]/70">No stretch level reached yet.</span>
            )}
            {stretch.next && (
              <span className="text-[var(--text)]/70">
                {formatMoney(quarter.target * stretch.next.reach - quarterSales)} more for {stretch.next.name} ({formatRate(stretch.next.rate)})
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
