import { supabase } from '../../lib/supabase'
import { monthKey, splitMonth } from '../months'
import { getStoreId } from '../store'
import type { TargetInputs } from './calc'

// Rows of consultant_shifts and target_settings (supabase/migrations/20261209050000).
export type ConsultantShifts = {
  id: number
  store_id: number
  consultant_id: number
  year: number
  month: number
  weekday_shifts: number
  weekend_shifts: number
  created_at: string
  updated_at: string
}

export type TargetSettings = {
  id: number
  store_id: number
  weekday_weight: number
  weekend_weight: number
  updated_at: string
}

export function shiftsMonth(shifts: ConsultantShifts): string {
  return monthKey(shifts.year, shifts.month)
}

// Everything the target calculation needs. These tables hold about one row per person per month,
// so the whole store's history is loaded at once.
export async function loadTargetInputs(): Promise<TargetInputs> {
  const storeId = await getStoreId()
  const [storeTargets, shifts, settings] = await Promise.all([
    supabase.from('store_targets').select('year, month, target_value').eq('store_id', storeId),
    supabase.from('consultant_shifts').select('*').eq('store_id', storeId),
    supabase.from('target_settings').select('*').eq('store_id', storeId).single(),
  ])
  if (storeTargets.error) throw storeTargets.error
  if (shifts.error) throw shifts.error
  if (settings.error) throw settings.error
  return {
    storeTargets: new Map(storeTargets.data.map((t) => [monthKey(t.year, t.month), Number(t.target_value)])),
    shifts: shifts.data,
    settings: settings.data,
  }
}

export async function saveShifts(consultantId: number, month: string, weekday: number, weekend: number): Promise<ConsultantShifts> {
  const { data, error } = await supabase
    .from('consultant_shifts')
    .upsert(
      { store_id: await getStoreId(), consultant_id: consultantId, ...splitMonth(month), weekday_shifts: weekday, weekend_shifts: weekend },
      { onConflict: 'consultant_id,year,month' },
    )
    .select()
    .single()
  if (error) throw error
  return data
}

export async function saveWeights(weekdayWeight: number, weekendWeight: number): Promise<TargetSettings> {
  const { data, error } = await supabase
    .from('target_settings')
    .update({ weekday_weight: weekdayWeight, weekend_weight: weekendWeight })
    .eq('store_id', await getStoreId())
    .select()
    .single()
  if (error) throw error
  return data
}
