import { useState, type FormEvent } from 'react'
import type { Consultant } from '../consultants/api'
import ConsultantSelect from '../consultants/ConsultantSelect'
import { Modal, errorClass, labelClass } from '../ui'
import { auditOrder, confirmPayment, deleteOrder } from './api'
import type { Order } from './types'

const cancelClass = 'px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.'
}

type ActionDialogProps = {
  order: Order
  consultants: Consultant[]
  onSaved: (order: Order) => void
  onClose: () => void
}

// A deliberate action on a sale that records who did it, picked from the Consultants list.
function RecordByDialog({
  title,
  label,
  missing,
  submitLabel,
  record,
  consultants,
  onSaved,
  onClose,
}: Omit<ActionDialogProps, 'order'> & {
  title: string
  label: string
  missing: string
  submitLabel: string
  record: (consultantId: number) => Promise<Order>
}) {
  const [personId, setPersonId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!personId) {
      setError(missing)
      return
    }
    setSaving(true)
    setError(null)
    try {
      onSaved(await record(Number(personId)))
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <label className="block">
          <span className={labelClass}>{label} *</span>
          <ConsultantSelect consultants={consultants} value={personId} onChange={setPersonId} />
        </label>
        {error && <div className={errorClass}>{error}</div>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelClass}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving...' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// Records who audited the sale. Auditing is always this separate, deliberate action (CLAUDE.md section 7).
export function AuditDialog({ order, ...props }: ActionDialogProps) {
  return (
    <RecordByDialog
      {...props}
      title={`Audit sale ${order.order_no}`}
      label="Audited by"
      missing="Choose who audited this sale."
      submitLabel="Mark audited"
      record={(id) => auditOrder(order.id, id)}
    />
  )
}

// Records that the payment link was paid, and who checked it.
export function PaymentDialog({ order, ...props }: ActionDialogProps) {
  return (
    <RecordByDialog
      {...props}
      title={`Payment received for ${order.order_no}?`}
      label="Checked by"
      missing="Choose who checked the payment."
      submitLabel="Mark payment received"
      record={(id) => confirmPayment(order.id, id)}
    />
  )
}

export function DeleteDialog({ order, onDeleted, onClose }: { order: Order; onDeleted: (id: number) => void; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await deleteOrder(order.id)
      onDeleted(order.id)
    } catch (err) {
      setError(errorMessage(err))
      setDeleting(false)
    }
  }

  return (
    <Modal title={`Delete sale ${order.order_no}?`} onClose={onClose}>
      <div className="text-sm text-[var(--text)]/80 mb-4">
        This sale will be removed permanently. This cannot be undone.
      </div>
      {error && <div className={`${errorClass} mb-4`}>{error}</div>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className={cancelClass}>
          Cancel
        </button>
        <button type="button" className="btn" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete permanently'}
        </button>
      </div>
    </Modal>
  )
}
