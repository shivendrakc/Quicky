import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Consultant } from '../consultants/api'
import ConsultantSelect from '../consultants/ConsultantSelect'
import { createOrder, updateOrder } from './api'
import { formatDateTime, parseMoney, todayIso } from './format'
import { deliveryDateLabel, deliveryTypeLabels, paymentMethodLabels, type DeliveryType, type Order, type OrderInput, type PaymentMethod } from './types'
import { Modal, Toggle, YesNo, errorClass, inputClass, labelClass } from '../ui'

// Log Sale form (CLAUDE.md section 5). Used for both adding and editing.

type FormState = {
  sale_date: string
  consultant_id: string
  order_no: string
  online: boolean
  casegoods: boolean
  dining_table: boolean
  sofa: boolean
  sofa_mto: boolean
  mto_confirmed: boolean
  guardsman_dining_table: boolean
  guardsman_sofa: boolean
  delivery_type: DeliveryType | ''
  out_of_metro_acknowledged: boolean
  delivery_date: string
  delivery_date_checked: boolean
  total_value: string
  deposit: string
  payment_method: PaymentMethod | ''
  payment_other: string
  payment_link: string
  entered_by_id: string
  notes: string
}

type Errors = Partial<Record<keyof FormState, string>>

const DELIVERY_TYPES = Object.keys(deliveryTypeLabels) as DeliveryType[]
const PAYMENT_METHODS = Object.keys(paymentMethodLabels) as PaymentMethod[]

function toFormState(order?: Order): FormState {
  return {
    sale_date: order?.sale_date ?? todayIso(),
    consultant_id: order ? String(order.consultant_id) : '',
    order_no: order?.order_no ?? '',
    online: order?.channel === 'online',
    casegoods: order?.casegoods ?? false,
    dining_table: order?.dining_table ?? false,
    sofa: order?.sofa ?? false,
    sofa_mto: order?.sofa_mto ?? false,
    // A saved MTO or Out of metro sale could only be saved with its confirmation ticked.
    mto_confirmed: order?.sofa_mto ?? false,
    guardsman_dining_table: order?.guardsman_dining_table ?? false,
    guardsman_sofa: order?.guardsman_sofa ?? false,
    delivery_type: order?.delivery_type ?? '',
    out_of_metro_acknowledged: order?.delivery_type === 'out_of_metro',
    delivery_date: order?.delivery_date ?? '',
    delivery_date_checked: order?.delivery_date_checked ?? false,
    total_value: order ? Number(order.total_value).toFixed(2) : '',
    deposit: order ? Number(order.deposit).toFixed(2) : '',
    payment_method: order?.payment_method ?? '',
    payment_other: order?.payment_other ?? '',
    payment_link: order?.payment_link ?? '',
    entered_by_id: order?.entered_by_id ? String(order.entered_by_id) : '',
    notes: order?.notes ?? '',
  }
}

function validate(form: FormState): Errors {
  const errors: Errors = {}
  if (!form.sale_date) errors.sale_date = 'Enter the sale date.'
  if (!form.consultant_id) errors.consultant_id = 'Choose the consultant.'
  if (!form.order_no.trim()) errors.order_no = 'Enter the order number.'
  if (form.sofa_mto && !form.mto_confirmed) errors.mto_confirmed = 'Confirm this with the customer before saving.'
  if (!form.delivery_type) errors.delivery_type = 'Choose the delivery type.'
  if (form.delivery_type === 'out_of_metro' && !form.out_of_metro_acknowledged) {
    errors.out_of_metro_acknowledged = 'Confirm the customer has been advised before saving.'
  }
  if (!form.total_value.trim()) errors.total_value = 'Enter the total value.'
  else if (Number.isNaN(parseMoney(form.total_value))) errors.total_value = 'Enter an amount like 1250.00.'
  if (form.deposit.trim() && Number.isNaN(parseMoney(form.deposit))) errors.deposit = 'Enter an amount like 250.00.'
  if (!form.payment_method) errors.payment_method = 'Choose the payment method.'
  if (form.payment_method === 'payment_link' && !form.payment_link.trim()) errors.payment_link = 'Enter the payment link sent to the customer.'
  if (form.payment_method === 'other' && !form.payment_other.trim()) errors.payment_other = 'Enter how the customer paid.'
  if (!form.entered_by_id) errors.entered_by_id = 'Choose who is making this entry.'
  return errors
}

// Only called after validate passes, so delivery type, payment method and both names are set.
function toInput(form: FormState): OrderInput {
  return {
    sale_date: form.sale_date,
    consultant_id: Number(form.consultant_id),
    order_no: form.order_no.trim(),
    channel: form.online ? 'online' : 'store',
    casegoods: form.casegoods,
    dining_table: form.dining_table,
    sofa: form.sofa,
    sofa_mto: form.sofa_mto,
    guardsman_dining_table: form.guardsman_dining_table,
    guardsman_sofa: form.guardsman_sofa,
    delivery_type: form.delivery_type as DeliveryType,
    delivery_date: form.delivery_date || null,
    delivery_date_checked: form.delivery_date_checked,
    total_value: parseMoney(form.total_value),
    deposit: form.deposit.trim() ? parseMoney(form.deposit) : 0,
    payment_method: form.payment_method as PaymentMethod,
    payment_other: form.payment_method === 'other' ? form.payment_other.trim() : null,
    payment_link: form.payment_method === 'payment_link' ? form.payment_link.trim() : null,
    entered_by_id: Number(form.entered_by_id),
    notes: form.notes.trim() || null,
  }
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
      {error && <span className={`block ${errorClass}`}>{error}</span>}
    </label>
  )
}

// A required acknowledgement the person must tick before the sale can be saved.
function Confirmation({
  checked,
  error,
  onChange,
  children,
}: {
  checked: boolean
  error?: string
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <div className="rounded-lg border border-orange-400/50 bg-orange-400/10 p-3">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="text-sm text-[var(--text-h)]">{children}</span>
      </label>
      {error && <span className={`block ${errorClass}`}>{error}</span>}
    </div>
  )
}

export default function OrderForm({
  order,
  consultants,
  onSaved,
  onClose,
}: {
  order?: Order
  consultants: Consultant[]
  onSaved: (order: Order) => void
  onClose: () => void
}) {
  const [form, setForm] = useState(() => toFormState(order))
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  // Deselecting a category resets its follow-up questions to no.
  const setDiningTable = (on: boolean) =>
    setForm((f) => ({ ...f, dining_table: on, guardsman_dining_table: on && f.guardsman_dining_table }))
  const setSofa = (on: boolean) =>
    setForm((f) => ({
      ...f,
      sofa: on,
      guardsman_sofa: on && f.guardsman_sofa,
      sofa_mto: on && f.sofa_mto,
      mto_confirmed: on && f.mto_confirmed,
    }))
  const setMto = (on: boolean) => setForm((f) => ({ ...f, sofa_mto: on, mto_confirmed: on && f.mto_confirmed }))

  const setDeliveryType = (type: DeliveryType) =>
    setForm((f) => ({
      ...f,
      delivery_type: type,
      out_of_metro_acknowledged: type === 'out_of_metro' && f.out_of_metro_acknowledged,
    }))

  // A date can only be confirmed once there is one.
  const setDeliveryDate = (value: string) =>
    setForm((f) => ({ ...f, delivery_date: value, delivery_date_checked: value !== '' && f.delivery_date_checked }))

  const dateLabel = deliveryDateLabel(form.delivery_type)
  const mtoWithoutDeposit = form.sofa_mto && (!form.deposit.trim() || parseMoney(form.deposit) === 0)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    setSaveError(null)
    try {
      const input = toInput(form)
      onSaved(order ? await updateOrder(order.id, input) : await createOrder(input))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal title={order ? `Edit sale ${order.order_no}` : 'Log sale'} wide onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {consultants.length === 0 && (
          <p className="rounded-lg border border-orange-400/50 bg-orange-400/10 p-3 text-sm text-[var(--text-h)]">
            There are no consultants yet.{' '}
            <Link to="/sales/consultants" className="font-semibold text-[var(--accent)]">
              Add consultants
            </Link>{' '}
            before logging a sale.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Sale date *" error={errors.sale_date}>
            <input type="date" className={inputClass} value={form.sale_date} onChange={(e) => set('sale_date', e.target.value)} />
          </Field>
          <div>
            <span className={labelClass}>Logged at</span>
            <div className="py-2 text-sm text-[var(--text)]/70">
              {order ? formatDateTime(order.logged_at) : 'Set automatically when saved'}
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Consultant *" error={errors.consultant_id}>
            <ConsultantSelect consultants={consultants} value={form.consultant_id} onChange={(v) => set('consultant_id', v)} />
          </Field>
          <Field label="Order number *" error={errors.order_no}>
            <input className={inputClass} value={form.order_no} onChange={(e) => set('order_no', e.target.value)} />
          </Field>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            checked={form.online}
            onChange={(e) => set('online', e.target.checked)}
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--text-h)]">Online sale</span>
            <span className="block text-xs text-[var(--text)]/60">
              Counts for the consultant but not towards the store budget. Leave unticked for a store sale.
            </span>
          </span>
        </label>

        <div>
          <span className={labelClass}>Category</span>
          <div className="flex flex-wrap gap-2">
            <Toggle label="Casegoods" pressed={form.casegoods} onChange={(v) => set('casegoods', v)} />
            <Toggle label="Dining Table" pressed={form.dining_table} onChange={setDiningTable} />
            <Toggle label="Sofa" pressed={form.sofa} onChange={setSofa} />
          </div>
          {(form.dining_table || form.sofa) && (
            <div className="mt-3 flex flex-wrap gap-6">
              {form.dining_table && (
                <div>
                  <span className={labelClass}>Guardsman on Dining Table</span>
                  <YesNo
                    label="Guardsman on Dining Table"
                    value={form.guardsman_dining_table}
                    onChange={(v) => set('guardsman_dining_table', v)}
                  />
                </div>
              )}
              {form.sofa && (
                <>
                  <div>
                    <span className={labelClass}>Guardsman on Sofa</span>
                    <YesNo label="Guardsman on Sofa" value={form.guardsman_sofa} onChange={(v) => set('guardsman_sofa', v)} />
                  </div>
                  <div>
                    <span className={labelClass}>Sofa made to order (MTO)</span>
                    <YesNo label="Sofa made to order" value={form.sofa_mto} onChange={setMto} />
                  </div>
                </>
              )}
            </div>
          )}
          {form.sofa_mto && (
            <div className="mt-3">
              <Confirmation checked={form.mto_confirmed} error={errors.mto_confirmed} onChange={(v) => set('mto_confirmed', v)}>
                I have confirmed with the customer that this made to order sale cannot be changed and is non-refundable.
              </Confirmation>
            </div>
          )}
        </div>

        <div>
          <span className={labelClass}>Delivery type *</span>
          <div role="group" aria-label="Delivery type" className="flex flex-wrap gap-2">
            {DELIVERY_TYPES.map((type) => (
              <Toggle
                key={type}
                label={deliveryTypeLabels[type]}
                pressed={form.delivery_type === type}
                onChange={() => setDeliveryType(type)}
              />
            ))}
          </div>
          {errors.delivery_type && <span className={`block ${errorClass}`}>{errors.delivery_type}</span>}
          {form.delivery_type === 'out_of_metro' && (
            <div className="mt-3">
              <Confirmation
                checked={form.out_of_metro_acknowledged}
                error={errors.out_of_metro_acknowledged}
                onChange={(v) => set('out_of_metro_acknowledged', v)}
              >
                I have advised the customer that out of metro delivery takes about 3 weeks after the dispatch date.
              </Confirmation>
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label={dateLabel}>
            <input type="date" className={inputClass} value={form.delivery_date} onChange={(e) => setDeliveryDate(e.target.value)} />
          </Field>
          <div>
            <span className={labelClass}>{dateLabel} checked</span>
            <YesNo
              label={`${dateLabel} checked`}
              value={form.delivery_date_checked}
              onChange={(v) => form.delivery_date && set('delivery_date_checked', v)}
            />
            {!form.delivery_date && <span className="block mt-1 text-xs text-[var(--text)]/60">Add a date first.</span>}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Total value (AUD) *" error={errors.total_value}>
            <input
              className={inputClass}
              inputMode="decimal"
              value={form.total_value}
              onChange={(e) => set('total_value', e.target.value)}
              placeholder="0.00"
            />
          </Field>
          <div>
            <Field label="Deposit (AUD)" error={errors.deposit}>
              <input
                className={inputClass}
                inputMode="decimal"
                value={form.deposit}
                onChange={(e) => set('deposit', e.target.value)}
                placeholder="0.00"
              />
            </Field>
            {mtoWithoutDeposit && !errors.deposit && (
              <span className="block mt-1 text-xs font-semibold text-orange-400">
                MTO needs a deposit. You can still save, but this sale will be flagged until the deposit is recorded.
              </span>
            )}
          </div>
        </div>

        <div>
          <span className={labelClass}>Payment method *</span>
          <div role="group" aria-label="Payment method" className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((method) => (
              <Toggle
                key={method}
                label={paymentMethodLabels[method]}
                pressed={form.payment_method === method}
                onChange={() => set('payment_method', method)}
              />
            ))}
          </div>
          {errors.payment_method && <span className={`block ${errorClass}`}>{errors.payment_method}</span>}
          {form.payment_method === 'payment_link' && (
            <div className="mt-3">
              <Field label="Payment link *" error={errors.payment_link}>
                <input
                  className={inputClass}
                  value={form.payment_link}
                  onChange={(e) => set('payment_link', e.target.value)}
                  placeholder="https://"
                />
              </Field>
              <span className="block mt-1 text-xs text-[var(--text)]/60">
                This sale is flagged 24 hours after it is logged until someone marks the payment as received.
              </span>
            </div>
          )}
          {form.payment_method === 'other' && (
            <div className="mt-3">
              <Field label="How did the customer pay? *" error={errors.payment_other}>
                <input
                  className={inputClass}
                  value={form.payment_other}
                  onChange={(e) => set('payment_other', e.target.value)}
                  placeholder="For example bank transfer or credit note"
                />
              </Field>
            </div>
          )}
        </div>

        <Field label="Entered by *" error={errors.entered_by_id}>
          <ConsultantSelect consultants={consultants} value={form.entered_by_id} onChange={(v) => set('entered_by_id', v)} />
        </Field>

        <Field label="Notes">
          <textarea className={`${inputClass} min-h-20`} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>

        {saveError && <div className={errorClass}>{saveError}</div>}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving...' : order ? 'Save changes' : 'Save sale'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
