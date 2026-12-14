import { supabase } from '../lib/supabase'
import type { Order } from './orders/types'

// Official written sales up to a cut-off date, entered by hand for a financial year the app joined part way
// through (migrations 20261211020000 and 20261212000000). Logged sales count only after as_of.
export type OpeningBalance = {
  id: number
  store_id: number
  start_year: number
  as_of: string
  // Consultants who have left and been deleted have theirs on Others.
  consultant_id: number
  amount: number
}

// The opening amount that applies, and the date it runs to.
export type Opening = { amount: number; asOf: string }

export async function listOpeningBalances(startYear: number): Promise<OpeningBalance[]> {
  const { data, error } = await supabase.from('opening_balances').select('*').eq('start_year', startYear)
  if (error) throw error
  return data
}

// The store's opening total (every row added up), or null when the year has none.
export function storeOpening(balances: OpeningBalance[]): Opening | null {
  if (balances.length === 0) return null
  const cents = balances.reduce((sum, b) => sum + Math.round(Number(b.amount) * 100), 0)
  return { amount: cents / 100, asOf: balances.reduce((latest, b) => (b.as_of > latest ? b.as_of : latest), balances[0].as_of) }
}

// One consultant's opening total, or null when they have none for the year.
export function consultantOpening(balances: OpeningBalance[], consultantId: number): Opening | null {
  const row = balances.find((b) => b.consultant_id === consultantId)
  return row ? { amount: Number(row.amount), asOf: row.as_of } : null
}

// Sales that count on top of an opening balance: only those after its cut-off date.
export function afterOpening(orders: Order[], opening: Opening | null): Order[] {
  return opening ? orders.filter((o) => o.sale_date > opening.asOf) : orders
}
