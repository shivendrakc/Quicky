import type { Order } from './orders/types'

// Counting rules from CLAUDE.md section 10. An order that includes a category counts as 1 for it.
export type SalesStats = {
  salesValue: number
  // Sales value without online sales: what counts towards the store budget.
  storeSalesValue: number
  orders: number
  sofa: number
  diningTable: number
  casegoods: number
  guardsmanDining: number
  guardsmanSofa: number
}

export function salesStats(orders: Order[]): SalesStats {
  // Sum in cents so many two-decimal amounts add up exactly.
  let cents = 0
  let storeCents = 0
  const stats: SalesStats = { salesValue: 0, storeSalesValue: 0, orders: 0, sofa: 0, diningTable: 0, casegoods: 0, guardsmanDining: 0, guardsmanSofa: 0 }
  for (const order of orders) {
    const value = Math.round(Number(order.total_value) * 100)
    cents += value
    if (order.channel !== 'online') storeCents += value
    stats.orders += 1
    if (order.sofa) stats.sofa += 1
    if (order.dining_table) stats.diningTable += 1
    if (order.casegoods) stats.casegoods += 1
    if (order.guardsman_dining_table) stats.guardsmanDining += 1
    if (order.guardsman_sofa) stats.guardsmanSofa += 1
  }
  stats.salesValue = cents / 100
  stats.storeSalesValue = storeCents / 100
  return stats
}

// Share of orders in a category that also took Guardsman. Null when there were none to attach to.
export function attachRate(guardsman: number, categoryOrders: number): number | null {
  return categoryOrders === 0 ? null : guardsman / categoryOrders
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`
}
