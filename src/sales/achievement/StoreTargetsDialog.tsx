import { useState, type FormEvent } from 'react'
import { financialYearLabel, longMonthLabel } from '../months'
import { formatMoney, parseMoney } from '../orders/format'
import { Modal, errorClass, inputClass, labelClass, smallButtonClass } from '../ui'
import { saveStoreTargets, type StoreTarget } from './storeTargetsApi'

// Sets the store's yearly target as 12 monthly targets (CLAUDE.md section 10a). A yearly amount
// can be split evenly, then any month adjusted; the year is always the sum of the months.

// Splits an amount into 12 parts to the cent; leftover cents go to the first months.
function splitEvenly(amount: number): string[] {
  const cents = Math.round(amount * 100)
  const base = Math.floor(cents / 12)
  return Array.from({ length: 12 }, (_, i) => ((base + (i < cents % 12 ? 1 : 0)) / 100).toFixed(2))
}

export default function StoreTargetsDialog({
  startYear,
  months,
  targetFor,
  onSaved,
  onClose,
}: {
  startYear: number
  months: string[]
  targetFor: (month: string) => number | null
  onSaved: (targets: StoreTarget[]) => void
  onClose: () => void
}) {
  const [values, setValues] = useState(() => months.map((m) => targetFor(m)?.toFixed(2) ?? ''))
  const [yearly, setYearly] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const parsed = values.map(parseMoney)
  const allValid = parsed.every((v) => !Number.isNaN(v))
  const total = allValid ? parsed.reduce((sum, v) => sum + Math.round(v * 100), 0) / 100 : null

  const handleSplit = () => {
    const amount = parseMoney(yearly)
    if (Number.isNaN(amount)) {
      setError('Enter a yearly amount like 1200000.')
      return
    }
    setError(null)
    setValues(splitEvenly(amount))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!allValid) {
      setError('Enter an amount for every month.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveStoreTargets(Object.fromEntries(months.map((m, i) => [m, parsed[i]]))))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the targets.')
      setSaving(false)
    }
  }

  return (
    <Modal title={`Store targets for ${financialYearLabel(startYear)}`} wide onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label className={labelClass} htmlFor="yearly-target">
            Yearly target (AUD)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="yearly-target"
              className={`${inputClass} max-w-56`}
              inputMode="decimal"
              value={yearly}
              onChange={(e) => setYearly(e.target.value)}
              placeholder="0.00"
            />
            <button type="button" className={smallButtonClass} onClick={handleSplit}>
              Split evenly across months
            </button>
          </div>
          <div className="mt-1 text-xs text-[var(--text)]/60">Then adjust any month below. The year is the total of the months.</div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {months.map((month, i) => (
            <label key={month} className="block">
              <span className={labelClass}>{longMonthLabel(month)}</span>
              <input
                className={inputClass}
                inputMode="decimal"
                value={values[i]}
                onChange={(e) => setValues((list) => list.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder="0.00"
              />
            </label>
          ))}
        </div>

        <div className="text-sm text-[var(--text-h)]">
          Yearly total: <span className="font-bold tabular-nums">{total === null ? 'fill in every month' : formatMoney(total)}</span>
        </div>

        {error && <div className={errorClass}>{error}</div>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving...' : 'Save targets'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
