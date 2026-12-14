import { supabase } from '../../lib/supabase'
import { getStoreId } from '../store'

// One row of the consultants table (migrations 20261209020000, 20261211010000 and 20261212000000).
export type Consultant = {
  id: number
  store_id: number
  name: string
  // Blank only on consultants added before codes existed.
  code: string | null
  // False once the consultant has left: their sales stay, but they are not offered on the sale form.
  active: boolean
  // The store's "Others": holds the history of consultants who have left and been deleted.
  is_others: boolean
  created_at: string
}

export type ConsultantInput = Pick<Consultant, 'name' | 'code'>

// "K C (952)", or just the name while no code is set.
export function consultantLabel(c: Consultant): string {
  return c.code ? `${c.name} (${c.code})` : c.name
}

export async function listConsultants(): Promise<Consultant[]> {
  const { data, error } = await supabase.from('consultants').select('*').order('name')
  if (error) throw error
  return data
}

export async function getConsultant(id: number): Promise<Consultant> {
  const { data, error } = await supabase.from('consultants').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

// New consultants are active unless stated, for example cover staff added on Targets & Commission.
export async function addConsultant(input: ConsultantInput & Partial<Pick<Consultant, 'active'>>): Promise<Consultant> {
  const { data, error } = await supabase
    .from('consultants')
    .insert({ ...input, store_id: await getStoreId() })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateConsultant(id: number, changes: Partial<ConsultantInput & Pick<Consultant, 'active'>>): Promise<Consultant> {
  const { data, error } = await supabase.from('consultants').update(changes).eq('id', id).select().single()
  if (error) throw error
  return data
}

// Deletes a consultant who has left, moving their sales, opening balance and shifts onto Others first
// (database function retire_consultant, one transaction). Cannot be undone.
export async function retireConsultant(id: number): Promise<void> {
  const { error } = await supabase.rpc('retire_consultant', { p_consultant_id: id })
  if (error) throw error
}

// " (left)" after the name of a consultant who has left. Others is not a person, so it has none.
export function leftSuffix(c: Consultant): string {
  return c.active || c.is_others ? '' : ' (left)'
}

// Plain wording for the database rules a person can run into here.
export function consultantErrorMessage(err: unknown): string {
  const { code, message } = (err ?? {}) as { code?: string; message?: string }
  if (code === '23505' && message?.includes('consultants_store_code_key')) return 'Someone on the list already has that code.'
  if (code === '23505') return 'Someone with that name is already on the list.'
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.'
}
