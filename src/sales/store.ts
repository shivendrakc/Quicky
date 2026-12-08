import { supabase } from '../lib/supabase'

// Single store for now (CLAUDE.md section 3). Looked up once and reused.
const STORE_NAME = 'Fyshwick'
let storeId: number | undefined

export async function getStoreId(): Promise<number> {
  if (storeId === undefined) {
    const { data, error } = await supabase.from('stores').select('id').eq('name', STORE_NAME).single()
    if (error) throw error
    storeId = data.id as number
  }
  return storeId
}
