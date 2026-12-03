import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  FilePlus2, FileText, HelpCircle, LayoutDashboard, LayoutTemplate, LogOut, Menu, PanelLeftClose, PanelLeftOpen,
  Moon, ScanSearch, Settings as SettingsIcon, Sun, UserRound, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/common/common'
import { cn } from '@/lib/utilities/cn'
import { useAuthStore } from '@/stores/auth'
import { applyTheme, useUiStore } from '@/stores/ui'
import { signOut } from '@/services/auth'
import { useSettings } from '@/hooks/queries'
import { errorMessage } from '@/lib/errors'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/resumes', label: 'My Resumes', icon: FileText, end: true },
  { to: '/resumes/new', label: 'Create Resume', icon: FilePlus2, end: true },
  { to: '/profile', label: 'My Profile', icon: UserRound, end: true },
  { to: '/templates', label: 'Templates', icon: LayoutTemplate, end: true },
  { to: '/ats-checker', label: 'ATS Checker', icon: ScanSearch, end: true },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, end: true },
  { to: '/help', label: 'Help & Support', icon: HelpCircle, end: true },
]

export function useLogout() {
  const navigate = useNavigate()
  const mark = useAuthStore((s) => s.markLoggedOutIntentionally)
  return async () => {
    try {
      mark()
      await signOut()
      navigate('/', { replace: true })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
}

function ThemeToggle({ collapsed }: { collapsed?: boolean }) {
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const isDark = document.documentElement.classList.contains('dark')
  const next = isDark ? 'light' : 'dark'
  return (
    <Button
      variant="ghost" className={cn('w-full justify-start', collapsed && 'justify-center px-0')}
      onClick={() => { setTheme(next); applyTheme(next) }}
      aria-label={`Switch to ${next} mode`} data-theme-current={theme}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      {!collapsed && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
    </Button>
  )
}

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const logout = useLogout()
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to} to={to} end={end} onClick={onNavigate} title={collapsed ? label : undefined}
          className={({ isActive }) =>
            cn(
              'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors',
              collapsed && 'justify-center px-0',
              isActive ? 'bg-primary-soft text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          {!collapsed && <span>{label}</span>}
        </NavLink>
      ))}
      <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3">
        <ThemeToggle collapsed={collapsed} />
        <Button
          variant="ghost" className={cn('w-full justify-start text-destructive hover:text-destructive', collapsed && 'justify-center px-0')}
          onClick={() => void logout()} title={collapsed ? 'Logout' : undefined}
        >
          <LogOut className="h-4 w-4" aria-hidden />
          {!collapsed && <span>Logout</span>}
        </Button>
      </div>
    </nav>
  )
}

export function AppLayout() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggle = useUiStore((s) => s.toggleSidebar)
  const setTheme = useUiStore((s) => s.setTheme)
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()
  const { data: settings } = useSettings()

  useEffect(() => { setDrawer(false) }, [pathname])
  // Apply the account's saved theme preference once it loads.
  useEffect(() => { if (settings) setTheme(settings.theme) }, [settings, setTheme])

  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside
        className={cn('sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-card p-3 transition-[width] md:flex', collapsed ? 'w-16' : 'w-60')}
      >
        <div className={cn('mb-4 flex items-center', collapsed ? 'justify-center' : 'justify-between px-2')}>
          <Link to="/dashboard" aria-label="CVForge dashboard"><Logo compact={collapsed} /></Link>
        </div>
        <NavList collapsed={collapsed} />
        <Button variant="ghost" size="sm" className="mt-2 justify-center" onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /><span>Collapse</span></>}
        </Button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur md:hidden">
          <Link to="/dashboard"><Logo /></Link>
          <Button variant="ghost" size="icon" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <Menu className="h-5 w-5" />
          </Button>
        </header>

        {drawer && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div className="absolute inset-0 bg-slate-950/50" onClick={() => setDrawer(false)} />
            <div className="absolute left-0 top-0 flex h-full w-72 max-w-[85%] flex-col bg-card p-3 shadow-soft">
              <div className="mb-3 flex items-center justify-between px-2">
                <Logo />
                <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setDrawer(false)}><X className="h-5 w-5" /></Button>
              </div>
              <NavList onNavigate={() => setDrawer(false)} />
            </div>
          </div>
        )}

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <ErrorBoundary resetKey={pathname}><Outlet /></ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
