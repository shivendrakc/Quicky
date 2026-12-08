import { useEffect, useMemo, useState } from 'react'
import { CircleAlert, CircleCheck, Plus } from 'lucide-react'
import { listConsultants, type Consultant } from '../consultants/api'
import { listOrders } from './api'
import { auditStatus, hoursSinceLogged, mtoDepositMissing, useNow, type AuditStatus } from './auditStatus'
import { formatDate, formatDateTime, formatMoney } from './format'
import { AuditDialog, DeleteDialog } from './OrderDialogs'
import OrderForm from './OrderForm'
import { deliveryDateLabel, deliveryTypeLabels, type Order } from './types'
import { inputClass, labelClass, smallButtonClass } from '../ui'

// Sales Orders page (CLAUDE.md sections 6 and 7).

type StatusFilter = 'all' | 'needs-audit' | 'yellow' | 'red' | 'audited' | 'mto-deposit'

type Dialog =
  | { kind: 'add' }
  | { kind: 'edit'; order: Order }
  | { kind: 'audit'; order: Order }
  | { kind: 'delete'; order: Order }
  | null

const rowClass: Record<AuditStatus, string> = {
  audited: '',
  new: '',
  yellow: 'bg-yellow-500/15',
  red: 'bg-red-500/20',
}

const statusLabel: Record<Exclude<AuditStatus, 'audited'>, string> = {
  new: 'New',
  yellow: 'Audit due',
  red: 'Overdue',
}

function newestFirst(a: Order, b: Order): number {
  return b.sale_date.localeCompare(a.sale_date) || Date.parse(b.logged_at) - Date.parse(a.logged_at)
}

function matchesStatus(order: Order, status: AuditStatus, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'needs-audit') return status !== 'audited'
  if (filter === 'mto-deposit') return mtoDepositMissing(order)
  return status === filter
}

function categories(order: Order): string {
  const list: string[] = []
  if (order.casegoods) list.push('Casegoods')
  if (order.dining_table) list.push('Dining Table')
  if (order.sofa) list.push('Sofa')
  return list.join(' + ')
}

function guardsman(order: Order): string[] {
  const list: string[] = []
  if (order.guardsman_dining_table) list.push('Guardsman Dining')
  if (order.guardsman_sofa) list.push('Guardsman Sofa')
  return list
}

const badgeClass = 'inline-block rounded px-2 py-0.5 text-xs font-semibold'

const thClass = 'px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-[var(--text)]/60 whitespace-nowrap'
const tdClass = 'px-3 py-2 align-top whitespace-nowrap'

export default function SalesOrders() {
  const now = useNow()
  const [orders, setOrders] = useState<Order[]>([])
  const [consultants, setConsultants] = useState<Consultant[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)

  const [search, setSearch] = useState('')
  const [consultant, setConsultant] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  useEffect(() => {
    Promise.all([listOrders(), listConsultants()])
      .then(([loadedOrders, loadedConsultants]) => {
        setOrders(loadedOrders)
        setConsultants(loadedConsultants)
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Could not load sales.'))
      .finally(() => setLoading(false))
  }, [])

  // Older sales may have no entered by or audited by name recorded.
  const nameOf = useMemo(() => {
    const names = new Map(consultants.map((c) => [c.id, c.name]))
    return (id: number | null) => (id !== null && names.get(id)) || 'Unknown'
  }, [consultants])

  const counts = useMemo(() => {
    const result = { yellow: 0, red: 0, mtoDeposit: 0 }
    for (const order of orders) {
      const s = auditStatus(order, now)
      if (s === 'yellow' || s === 'red') result[s] += 1
      if (mtoDepositMissing(order)) result.mtoDeposit += 1
    }
    return result
  }, [orders, now])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return orders
      .filter((o) => {
        if (consultant && String(o.consultant_id) !== consultant) return false
        if (fromDate && o.sale_date < fromDate) return false
        if (toDate && o.sale_date > toDate) return false
        if (!matchesStatus(o, auditStatus(o, now), status)) return false
        if (!term) return true
        return [o.order_no, nameOf(o.consultant_id), nameOf(o.entered_by_id), o.notes ?? ''].some((v) => v.toLowerCase().includes(term))
      })
      .sort(newestFirst)
  }, [orders, search, consultant, fromDate, toDate, status, now, nameOf])

  const filtersActive = search || consultant || fromDate || toDate || status !== 'all'

  const clearFilters = () => {
    setSearch('')
    setConsultant('')
    setFromDate('')
    setToDate('')
    setStatus('all')
  }

  const replaceOrder = (saved: Order) => {
    setOrders((list) => (list.some((o) => o.id === saved.id) ? list.map((o) => (o.id === saved.id ? saved : o)) : [saved, ...list]))
    setDialog(null)
  }

  const removeOrder = (id: number) => {
    setOrders((list) => list.filter((o) => o.id !== id))
    setDialog(null)
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className="w-full text-left text-sm">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div className="text-[var(--text)]/80">
          <span className="font-semibold text-[var(--text-h)]">{orders.length}</span> sales logged
          {counts.yellow > 0 && <span className="ml-3 rounded px-2 py-0.5 bg-yellow-500/15">{counts.yellow} audit due (24h+)</span>}
          {counts.red > 0 && <span className="ml-3 rounded px-2 py-0.5 bg-red-500/20">{counts.red} overdue (48h+)</span>}
          {counts.mtoDeposit > 0 && (
            <span className="ml-3 rounded px-2 py-0.5 bg-orange-400/20 text-orange-300">{counts.mtoDeposit} MTO deposit missing</span>
          )}
        </div>
        <button className="btn gap-2" onClick={() => setDialog({ kind: 'add' })}>
          <Plus size={18} />
          Add sale
        </button>
      </div>

      <div className="grid gap-3 mb-5 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block">
          <span className={labelClass}>Search</span>
          <input className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order no, name, notes" />
        </label>
        <label className="block">
          <span className={labelClass}>Consultant</span>
          <select className={inputClass} value={consultant} onChange={(e) => setConsultant(e.target.value)}>
            <option value="">All consultants</option>
            {consultants.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Sale date from</span>
          <input type="date" className={inputClass} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="block">
          <span className={labelClass}>Sale date to</span>
          <input type="date" className={inputClass} value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        <label className="block">
          <span className={labelClass}>Status</span>
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
            <option value="all">All</option>
            <option value="needs-audit">Not audited</option>
            <option value="yellow">Audit due (24h+)</option>
            <option value="red">Overdue (48h+)</option>
            <option value="audited">Audited</option>
            <option value="mto-deposit">MTO deposit missing</option>
          </select>
        </label>
      </div>

      {loading ? (
        <p className="py-12 text-center text-[var(--text)]/70">Loading sales...</p>
      ) : loadError ? (
        <p className="py-12 text-center text-red-400">Could not load sales: {loadError}</p>
      ) : visible.length === 0 ? (
        <div className="py-12 text-center text-[var(--text)]/70">
          {filtersActive ? (
            <>
              No sales match these filters.{' '}
              <button className="font-semibold text-[var(--accent)] cursor-pointer" onClick={clearFilters}>
                Clear filters
              </button>
            </>
          ) : (
            'No sales logged yet. Use Add sale to log the first one.'
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full">
            <thead className="border-b border-[var(--border)]">
              <tr>
                <th className={thClass}>Audit</th>
                <th className={thClass}>Sale date</th>
                <th className={thClass}>Order no</th>
                <th className={thClass}>Consultant</th>
                <th className={thClass}>Category</th>
                <th className={thClass}>Guardsman</th>
                <th className={thClass}>Delivery type</th>
                <th className={thClass}>Delivery date</th>
                <th className={`${thClass} text-right`}>Total</th>
                <th className={`${thClass} text-right`}>Deposit</th>
                <th className={thClass}>Entered by</th>
                <th className={thClass}>Logged</th>
                <th className={thClass}>Notes</th>
                <th className={thClass}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((order) => {
                const s = auditStatus(order, now)
                return (
                  <tr key={order.id} className={`border-b border-[var(--border)] last:border-0 ${rowClass[s]}`}>
                    <td className={tdClass}>
                      {s === 'audited' ? (
                        <div title={order.audited_at ? formatDateTime(order.audited_at) : undefined}>
                          <div className="font-semibold text-[var(--text-h)]">Audited</div>
                          <div className="text-xs text-[var(--text)]/60">by {nameOf(order.audited_by_id)}</div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-semibold text-[var(--text-h)]">{statusLabel[s]}</div>
                          <div className="text-xs text-[var(--text)]/60">{Math.floor(hoursSinceLogged(order, now))}h since logged</div>
                          <button className={`${smallButtonClass} mt-1.5`} onClick={() => setDialog({ kind: 'audit', order })}>
                            <CircleCheck size={14} />
                            Audited
                          </button>
                        </div>
                      )}
                    </td>
                    <td className={tdClass}>{formatDate(order.sale_date)}</td>
                    <td className={`${tdClass} font-semibold text-[var(--text-h)]`}>{order.order_no}</td>
                    <td className={tdClass}>{nameOf(order.consultant_id)}</td>
                    <td className={tdClass}>
                      <div>{categories(order)}</div>
                      {order.sofa_mto && <span className={`${badgeClass} mt-1 bg-[var(--accent-bg)] text-[var(--accent)]`}>Sofa MTO</span>}
                    </td>
                    <td className={tdClass}>
                      <div className="flex flex-col items-start gap-1">
                        {guardsman(order).map((g) => (
                          <span key={g} className={`${badgeClass} bg-emerald-500/20 text-emerald-300`}>
                            {g}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className={tdClass}>
                      {order.delivery_type ? deliveryTypeLabels[order.delivery_type] : <span className="text-[var(--text)]/50">Not set</span>}
                    </td>
                    <td className={tdClass}>
                      {order.delivery_date ? (
                        <>
                          {(order.delivery_type === 'out_of_metro' || order.delivery_type === 'pick_up') && (
                            <div className="text-xs text-[var(--text)]/60">{deliveryDateLabel(order.delivery_type)}</div>
                          )}
                          <div>{formatDate(order.delivery_date)}</div>
                          {order.delivery_date_checked ? (
                            <div className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                              <CircleCheck size={13} /> Checked
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-xs font-semibold text-orange-400">
                              <CircleAlert size={13} /> Not checked
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-[var(--text)]/50">Not set</span>
                      )}
                    </td>
                    <td className={`${tdClass} text-right tabular-nums`}>{formatMoney(order.total_value)}</td>
                    <td className={`${tdClass} text-right tabular-nums`}>
                      <div>{formatMoney(order.deposit)}</div>
                      {mtoDepositMissing(order) && (
                        <span className={`${badgeClass} mt-1 bg-orange-400/20 text-orange-300`}>MTO deposit missing</span>
                      )}
                    </td>
                    <td className={tdClass}>{nameOf(order.entered_by_id)}</td>
                    <td className={tdClass}>{formatDateTime(order.logged_at)}</td>
                    <td className="px-3 py-2 align-top max-w-xs truncate" title={order.notes ?? undefined}>
                      {order.notes}
                    </td>
                    <td className={tdClass}>
                      <div className="flex gap-2">
                        <button className={smallButtonClass} onClick={() => setDialog({ kind: 'edit', order })}>
                          Edit
                        </button>
                        <button className={smallButtonClass} onClick={() => setDialog({ kind: 'delete', order })}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.kind === 'add' && <OrderForm consultants={consultants} onSaved={replaceOrder} onClose={closeDialog} />}
      {dialog?.kind === 'edit' && (
        <OrderForm order={dialog.order} consultants={consultants} onSaved={replaceOrder} onClose={closeDialog} />
      )}
      {dialog?.kind === 'audit' && (
        <AuditDialog order={dialog.order} consultants={consultants} onAudited={replaceOrder} onClose={closeDialog} />
      )}
      {dialog?.kind === 'delete' && <DeleteDialog order={dialog.order} onDeleted={removeOrder} onClose={closeDialog} />}
    </div>
  )
}
