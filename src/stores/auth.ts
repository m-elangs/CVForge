import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'

interface AuthState {
  session: Session | null
  user: User | null
  /** True until the persisted session has been read. */
  loading: boolean
  /** Set when the session disappeared without an explicit logout (expiry / revocation). */
  sessionExpired: boolean
  /** True while the user arrived through a password-recovery link. */
  recovering: boolean
  init: () => () => void
  markLoggedOutIntentionally: () => void
  clearExpired: () => void
}

let intentionalSignOut = false

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  loading: true,
  sessionExpired: false,
  recovering: false,
  init: () => {
    if (!isSupabaseConfigured) {
      set({ loading: false })
      return () => undefined
    }
    void supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, user: data.session?.user ?? null, loading: false })
    })
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const hadSession = get().session !== null
      if (event === 'SIGNED_OUT' && hadSession && !intentionalSignOut) {
        set({ sessionExpired: true })
      }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') intentionalSignOut = false
      set({
        session, user: session?.user ?? null, loading: false,
        recovering: event === 'PASSWORD_RECOVERY' ? true : event === 'SIGNED_OUT' ? false : get().recovering,
      })
    })
    return () => data.subscription.unsubscribe()
  },
  markLoggedOutIntentionally: () => { intentionalSignOut = true },
  clearExpired: () => set({ sessionExpired: false }),
}))
