import { supabase } from '../../lib/supabase'
import { monthKey, splitMonth } from '../months'
import { getStoreId } from '../store'
import type { TargetInputs } from './calc'

// Rows of consultant_shifts, target_settings and month_day_counts (migrations 20261209050000 and 20261211030000).
export type ConsultantShifts = {
  id: number
  store_id: number
  consultant_id: number
  year: number
  month: number
  weekday_shifts: number
  weekend_shifts: number
  // Share added to this consultant's target for the month (0.2 = 20%).
  loading: number
  created_at: string
  updated_at: string
}

export type TargetSettings = {
  id: number
  store_id: number
  // One weekend day is worth this many weekdays when the store budget is split.
  weekend_ratio: number
  // Share added to every individual target (0.07 = 7%).
  hurdle: number
  updated_at: string
}

// Adjusted weekday and weekend day counts for one month (the calendar's are used otherwise).
export type MonthDayCounts = {
  id: number
  store_id: number
  year: number
  month: number
  weekday_days: number
  weekend_days: number
  updated_at: string
}

export function shiftsMonth(shifts: ConsultantShifts): string {
  return monthKey(shifts.year, shifts.month)
}

// Everything the target calculation needs. These tables hold about one row per person per month,
// so the whole store's history is loaded at once.
export async function loadTargetInputs(): Promise<TargetInputs> {
  const storeId = await getStoreId()
  const [storeTargets, shifts, settings, dayCounts] = await Promise.all([
    supabase.from('store_targets').select('year, month, target_value').eq('store_id', storeId),
    supabase.from('consultant_shifts').select('*').eq('store_id', storeId),
    supabase.from('target_settings').select('*').eq('store_id', storeId).single(),
    supabase.from('month_day_counts').select('*').eq('store_id', storeId),
  ])
  if (storeTargets.error) throw storeTargets.error
  if (shifts.error) throw shifts.error
  if (settings.error) throw settings.error
  if (dayCounts.error) throw dayCounts.error
  return {
    storeTargets: new Map(storeTargets.data.map((t) => [monthKey(t.year, t.month), Number(t.target_value)])),
    shifts: shifts.data,
    settings: settings.data,
    dayCounts: dayCounts.data,
  }
}

export async function saveShifts(
  consultantId: number,
  month: string,
  shifts: Pick<ConsultantShifts, 'weekday_shifts' | 'weekend_shifts' | 'loading'>,
): Promise<ConsultantShifts> {
  const { data, error } = await supabase
    .from('consultant_shifts')
    .upsert(
      { store_id: await getStoreId(), consultant_id: consultantId, ...splitMonth(month), ...shifts },
      { onConflict: 'consultant_id,year,month' },
    )
    .select()
    .single()
  if (error) throw error
  return data
}

export function dayCountsMonth(counts: MonthDayCounts): string {
  return monthKey(counts.year, counts.month)
}

export async function saveSettings(settings: Pick<TargetSettings, 'weekend_ratio' | 'hurdle'>): Promise<TargetSettings> {
  const { data, error } = await supabase
    .from('target_settings')
    .update(settings)
    .eq('store_id', await getStoreId())
    .select()
    .single()
  if (error) throw error
  return data
}

export async function saveDayCounts(month: string, weekdayDays: number, weekendDays: number): Promise<MonthDayCounts> {
  const { data, error } = await supabase
    .from('month_day_counts')
    .upsert(
      { store_id: await getStoreId(), ...splitMonth(month), weekday_days: weekdayDays, weekend_days: weekendDays },
      { onConflict: 'store_id,year,month' },
    )
    .select()
    .single()
  if (error) throw error
  return data
}

// Goes back to the calendar's day counts for the month.
export async function resetDayCounts(month: string): Promise<void> {
  const { year, month: m } = splitMonth(month)
  const { error } = await supabase.from('month_day_counts').delete().eq('store_id', await getStoreId()).eq('year', year).eq('month', m)
  if (error) throw error
}
