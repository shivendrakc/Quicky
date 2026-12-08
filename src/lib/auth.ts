import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

// Each login lasts this long, counted from the moment that device signed in.
export const SESSION_HOURS = 12
const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000

// Everyone shares one account, so only end this device's session. The default
// (global) scope would log out every other device using the same account.
export function signOut() {
  return supabase.auth.signOut({ scope: 'local' })
}

// When this session was signed in, from the token's `amr` claim. It stays the same
// across token refreshes, unlike `iat`, and belongs to this device only.
function signedInAt(session: Session): number {
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const amr: { timestamp: number }[] = JSON.parse(atob(payload)).amr ?? []
    if (amr.length > 0) return Math.min(...amr.map((m) => m.timestamp)) * 1000
  } catch {
    // Fall through to the account-level timestamp.
  }
  return new Date(session.user.last_sign_in_at ?? Date.now()).getTime()
}

// The current session, or null when signed out or past SESSION_HOURS.
export function useAuthSession() {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      clearTimeout(timer)
      const msLeft = next ? signedInAt(next) + SESSION_MS - Date.now() : 0
      // Supabase calls must not run inside this callback, so the sign out is deferred.
      if (next) timer = setTimeout(signOut, Math.max(0, msLeft))
      setSession(next && msLeft > 0 ? next : null)
      setLoading(false)
    })

    return () => {
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [])

  return { loading, session }
}
