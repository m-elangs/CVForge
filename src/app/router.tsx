import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { GuestRoute, ProtectedRoute } from '@/components/layout/guards'
import { Spinner } from '@/components/common/common'
import { Button } from '@/components/ui/button'

const LandingPage = lazy(() => import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage })))
const TermsPage = lazy(() => import('@/features/landing/LegalAndHelpPages').then((m) => ({ default: m.TermsPage })))
const PrivacyPage = lazy(() => import('@/features/landing/LegalAndHelpPages').then((m) => ({ default: m.PrivacyPage })))
const HelpPage = lazy(() => import('@/features/landing/LegalAndHelpPages').then((m) => ({ default: m.HelpPage })))

const LoginPage = lazy(() => import('@/features/auth/pages').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('@/features/auth/pages').then((m) => ({ default: m.RegisterPage })))
const VerifyEmailPage = lazy(() => import('@/features/auth/pages').then((m) => ({ default: m.VerifyEmailPage })))
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@/features/auth/pages').then((m) => ({ default: m.ResetPasswordPage })))

const DashboardPage = lazy(() => import('@/features/resumes/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const ResumesPage = lazy(() => import('@/features/resumes/ResumesPage').then((m) => ({ default: m.ResumesPage })))
const ResumeEditorPage = lazy(() => import('@/features/resumes/ResumeEditorPage').then((m) => ({ default: m.ResumeEditorPage })))
const VersionsPage = lazy(() => import('@/features/versions/VersionsPage').then((m) => ({ default: m.VersionsPage })))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const TemplatesPage = lazy(() => import('@/features/templates/TemplatesPage').then((m) => ({ default: m.TemplatesPage })))
const AtsCheckerPage = lazy(() => import('@/features/ats/AtsCheckerPage').then((m) => ({ default: m.AtsCheckerPage })))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))

const withSuspense = (el: React.ReactNode) => (
  <Suspense fallback={<div className="min-h-[40vh]"><Spinner /></div>}>{el}</Suspense>
)

function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-sm text-muted-foreground">The page you are looking for does not exist.</p>
      <Button className="mt-5" asChild><Link to="/">Return home</Link></Button>
    </div>
  )
}

export const router = createBrowserRouter([
  { path: '/', element: withSuspense(<LandingPage />) },
  { path: '/terms', element: withSuspense(<TermsPage />) },
  { path: '/privacy', element: withSuspense(<PrivacyPage />) },
  { path: '/verify-email', element: withSuspense(<VerifyEmailPage />) },
  { path: '/reset-password', element: withSuspense(<ResetPasswordPage />) },

  {
    element: <GuestRoute />,
    children: [
      { path: '/login', element: withSuspense(<LoginPage />) },
      { path: '/register', element: withSuspense(<RegisterPage />) },
      { path: '/forgot-password', element: withSuspense(<ForgotPasswordPage />) },
    ],
  },

  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/dashboard', element: withSuspense(<DashboardPage />) },
          { path: '/resumes', element: withSuspense(<ResumesPage />) },
          { path: '/resumes/new', element: withSuspense(<ResumeEditorPage />) },
          { path: '/resumes/:id/edit', element: withSuspense(<ResumeEditorPage />) },
          { path: '/resumes/:id/versions', element: withSuspense(<VersionsPage />) },
          { path: '/profile', element: withSuspense(<ProfilePage />) },
          { path: '/templates', element: withSuspense(<TemplatesPage />) },
          { path: '/ats-checker', element: withSuspense(<AtsCheckerPage />) },
          { path: '/settings', element: withSuspense(<SettingsPage />) },
          { path: '/help', element: withSuspense(<HelpPage />) },
        ],
      },
    ],
  },

  { path: '/home', element: <Navigate to="/" replace /> },
  { path: '*', element: <NotFoundPage /> },
], {
  basename: import.meta.env.BASE_URL,
})
