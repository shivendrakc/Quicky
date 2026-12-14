import { supabase } from '../../lib/supabase'
import { getStoreId } from '../store'
import type { Order, OrderInput } from './types'

export async function listOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('sale_date', { ascending: false })
    .order('logged_at', { ascending: false })
  if (error) throw error
  return data
}

// Every sale with a sale date between from and to (inclusive, YYYY-MM-DD). Fetched in pages,
// because a single request returns at most 1000 rows.
export async function listOrdersBetween(from: string, to: string): Promise<Order[]> {
  const pageSize = 1000
  const all: Order[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .gte('sale_date', from)
      .lte('sale_date', to)
      .order('id')
      .range(offset, offset + pageSize - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < pageSize) return all
  }
}

// One consultant's sales with a sale date between from and to (inclusive, YYYY-MM-DD).
export async function listConsultantOrders(consultantId: number, from: string, to: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('consultant_id', consultantId)
    .gte('sale_date', from)
    .lte('sale_date', to)
  if (error) throw error
  return data
}

export async function createOrder(input: OrderInput): Promise<Order> {
  const { data, error } = await supabase
    .from('orders')
    .insert({ ...input, store_id: await getStoreId() })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateOrder(id: number, input: OrderInput): Promise<Order> {
  const { data, error } = await supabase.from('orders').update(input).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function auditOrder(id: number, auditedById: number): Promise<Order> {
  const { data, error } = await supabase
    .from('orders')
    .update({ audited_at: new Date().toISOString(), audited_by_id: auditedById })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function confirmPayment(id: number, receivedById: number): Promise<Order> {
  const { data, error } = await supabase
    .from('orders')
    .update({ payment_received_at: new Date().toISOString(), payment_received_by_id: receivedById })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteOrder(id: number): Promise<void> {
  const { error } = await supabase.from('orders').delete().eq('id', id)
  if (error) throw error
}
