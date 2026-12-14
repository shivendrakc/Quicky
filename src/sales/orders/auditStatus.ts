import { useEffect, useState } from 'react'
import type { Order } from './types'

// CLAUDE.md section 7. Computed live from timestamps, never stored.
export type AuditStatus = 'audited' | 'new' | 'yellow' | 'red'

const HOUR_MS = 60 * 60 * 1000

export function hoursSinceLogged(order: Order, now: number): number {
  return (now - Date.parse(order.logged_at)) / HOUR_MS
}

export function auditStatus(order: Order, now: number): AuditStatus {
  if (order.audited_at) return 'audited'
  const hours = hoursSinceLogged(order, now)
  if (hours >= 48) return 'red'
  if (hours >= 24) return 'yellow'
  return 'new'
}

// The current time, refreshed once a minute so row colors change without a page refresh.
export function useNow(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

// A payment link sale is watched until someone confirms the payment arrived: "awaiting" for the
// first 24 hours after it is logged, then "overdue". "none" for every other sale.
export type PaymentStatus = 'none' | 'received' | 'awaiting' | 'overdue'

export function paymentStatus(order: Order, now: number): PaymentStatus {
  if (order.payment_method !== 'payment_link') return 'none'
  if (order.payment_received_at) return 'received'
  return hoursSinceLogged(order, now) >= 24 ? 'overdue' : 'awaiting'
}

// An MTO sofa can be logged before the deposit arrives (the payment link lasts 24 hours),
// but stays flagged until a deposit is recorded.
export function mtoDepositMissing(order: Order): boolean {
  return order.sofa_mto && Number(order.deposit) === 0
}
