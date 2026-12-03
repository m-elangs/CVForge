import { useEffect, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { applyTheme, useUiStore } from '@/stores/ui'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { toAppError } from '@/lib/errors'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        const code = toAppError(err).code
        if (code === 'forbidden' || code === 'not_found' || code === 'invalid') return false
        return count < 2
      },
    },
  },
})

export function Providers({ children }: { children: ReactNode }) {
  const init = useAuthStore((s) => s.init)
  const theme = useUiStore((s) => s.theme)

  useEffect(() => init(), [init])

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  // Never serve a previous user's cached data to the next user.
  const userId = useAuthStore((s) => s.user?.id)
  useEffect(() => { queryClient.clear() }, [userId])

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster richColors closeButton position="top-right" theme={theme} />
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
