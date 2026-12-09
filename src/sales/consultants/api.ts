import { supabase } from '../../lib/supabase'
import { getStoreId } from '../store'

// One row of the consultants table (supabase/migrations/20261209020000_consultants.sql).
export type Consultant = {
  id: number
  store_id: number
  name: string
  created_at: string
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

export async function addConsultant(name: string): Promise<Consultant> {
  const { data, error } = await supabase
    .from('consultants')
    .insert({ name, store_id: await getStoreId() })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function renameConsultant(id: number, name: string): Promise<Consultant> {
  const { data, error } = await supabase.from('consultants').update({ name }).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteConsultant(id: number): Promise<void> {
  const { error } = await supabase.from('consultants').delete().eq('id', id)
  if (error) throw error
}

// Plain wording for the two database rules a person can run into here.
export function consultantErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code
  if (code === '23505') return 'Someone with that name is already on the list.'
  if (code === '23503') return 'This consultant is linked to sales, so they cannot be deleted. Rename them instead.'
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.'
}
