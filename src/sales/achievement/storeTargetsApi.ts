import { supabase } from '../../lib/supabase'
import { monthKey, splitMonth } from '../months'
import { getStoreId } from '../store'

// One row of store_targets (supabase/migrations/20261209040000_store_targets.sql).
export type StoreTarget = {
  id: number
  store_id: number
  year: number
  month: number
  target_value: number
  created_at: string
  updated_at: string
}

export function storeTargetMonth(target: StoreTarget): string {
  return monthKey(target.year, target.month)
}

// The monthly targets of one financial year (July of startYear to June of the next year).
export async function listStoreTargets(startYear: number): Promise<StoreTarget[]> {
  const { data, error } = await supabase
    .from('store_targets')
    .select('*')
    .eq('store_id', await getStoreId())
    .or(`and(year.eq.${startYear},month.gte.7),and(year.eq.${startYear + 1},month.lte.6)`)
  if (error) throw error
  return data
}

// Creates or replaces the targets for the given months, keyed "YYYY-MM".
export async function saveStoreTargets(values: Record<string, number>): Promise<StoreTarget[]> {
  const storeId = await getStoreId()
  const rows = Object.entries(values).map(([key, value]) => ({ store_id: storeId, ...splitMonth(key), target_value: value }))
  const { data, error } = await supabase.from('store_targets').upsert(rows, { onConflict: 'store_id,year,month' }).select()
  if (error) throw error
  return data
}
