// One row of the orders table (supabase/migrations/20261209000000 to 20261209020000).
export type DeliveryType = 'metro' | 'service_area' | 'out_of_metro' | 'pick_up'

// Online sales count for the consultant but not towards the store budget (migration 20261211000000).
export type Channel = 'store' | 'online'

// Migration 20261211010000. "Other" has the method typed in (payment_other).
export type PaymentMethod = 'cash' | 'eftpos' | 'payment_link' | 'other'

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: 'Cash',
  eftpos: 'EFTPOS',
  payment_link: 'Payment link',
  other: 'Other',
}

export type Order = {
  id: number
  store_id: number
  sale_date: string
  logged_at: string
  consultant_id: number
  order_no: string
  channel: Channel
  casegoods: boolean
  dining_table: boolean
  sofa: boolean
  sofa_mto: boolean
  guardsman_dining_table: boolean
  guardsman_sofa: boolean
  delivery_type: DeliveryType | null
  delivery_date: string | null
  delivery_date_checked: boolean
  total_value: number
  deposit: number
  // Blank only on older sales.
  payment_method: PaymentMethod | null
  payment_other: string | null
  payment_link: string | null
  // Set by the Payment received action on a payment link sale.
  payment_received_at: string | null
  payment_received_by_id: number | null
  // Blank only on older sales that had no name recorded.
  entered_by_id: number | null
  notes: string | null
  audited_at: string | null
  audited_by_id: number | null
  updated_at: string
}

// The fields the Log Sale form writes. The database sets logged_at and updated_at,
// audit fields are only written by the Audited action, and payment received fields by the Payment received action.
export type OrderInput = Omit<
  Order,
  'id' | 'store_id' | 'logged_at' | 'audited_at' | 'audited_by_id' | 'payment_received_at' | 'payment_received_by_id' | 'updated_at'
>

export const deliveryTypeLabels: Record<DeliveryType, string> = {
  metro: 'Metro',
  service_area: 'Service area',
  out_of_metro: 'Out of metro',
  pick_up: 'Pick up',
}

// For Out of metro the date recorded is the dispatch date; for Pick up it is the pick up date.
export function deliveryDateLabel(type: DeliveryType | '' | null): string {
  if (type === 'out_of_metro') return 'Dispatch date'
  if (type === 'pick_up') return 'Pick up date'
  return 'Delivery date'
}
