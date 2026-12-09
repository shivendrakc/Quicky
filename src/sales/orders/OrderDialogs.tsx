import { useState, type FormEvent } from 'react'
import type { Consultant } from '../consultants/api'
import ConsultantSelect from '../consultants/ConsultantSelect'
import { Modal, errorClass, labelClass } from '../ui'
import { auditOrder, deleteOrder } from './api'
import type { Order } from './types'

const cancelClass = 'px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.'
}

// Records who audited the sale. Auditing is always this separate, deliberate action (CLAUDE.md section 7).
export function AuditDialog({
  order,
  consultants,
  onAudited,
  onClose,
}: {
  order: Order
  consultants: Consultant[]
  onAudited: (order: Order) => void
  onClose: () => void
}) {
  const [auditedById, setAuditedById] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!auditedById) {
      setError('Choose who audited this sale.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      onAudited(await auditOrder(order.id, Number(auditedById)))
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal title={`Audit sale ${order.order_no}`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <label className="block">
          <span className={labelClass}>Audited by *</span>
          <ConsultantSelect consultants={consultants} value={auditedById} onChange={setAuditedById} />
        </label>
        {error && <div className={errorClass}>{error}</div>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelClass}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving...' : 'Mark audited'}
          </button>
        </div>
      </form>
    </Modal>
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
