import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { Spinner } from '@/components/common/common'
import { isSupabaseConfigured } from '@/lib/supabase'
import { SetupRequired } from '@/features/auth/SetupRequired'

/** Gate for private routes. Authorisation itself is enforced by RLS; this only controls navigation. */
export function ProtectedRoute() {
  const { user, loading, sessionExpired, clearExpired } = useAuthStore()
  const location = useLocation()

  useEffect(() => {
    if (sessionExpired && !user) {
      toast.error('Your session has expired. Please sign in again.')
      clearExpired()
    }
  }, [sessionExpired, user, clearExpired])

  if (!isSupabaseConfigured) return <SetupRequired />
  if (loading) return <div className="min-h-screen"><Spinner label="Checking your session" /></div>
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}

/** Login / register pages: signed-in users are sent to the dashboard. */
export function GuestRoute() {
  const { user, loading } = useAuthStore()
  if (!isSupabaseConfigured) return <SetupRequired />
  if (loading) return <div className="min-h-screen"><Spinner /></div>
  if (user) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
