import { Link } from 'react-router-dom'
import {
  Clock, FileCheck2, FileEdit, FilePlus2, FileText, LayoutTemplate, ScanSearch, UserRound,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, Skeleton } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/common/common'
import { ResumeCard } from '@/components/dashboard/ResumeCard'
import { useProfile, useResumeList, useResumeStats } from '@/hooks/queries'
import { useAuthStore } from '@/stores/auth'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: profile } = useProfile()
  const stats = useResumeStats()
  const recent = useResumeList({ sort: 'updated_desc', limit: 6 })

  const displayName =
    profile?.fullName?.trim() ||
    (user?.user_metadata?.full_name as string | undefined)?.trim() ||
    user?.email?.split('@')[0] ||
    'there'

  return (
    <div className="space-y-8">
      {/* Welcome section */}
      <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting()}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your resumes, update your centralized career profile, and check ATS readiness in one place.
          </p>
        </div>
        <Button size="lg" asChild>
          <Link to="/resumes/new">
            <FilePlus2 className="h-4 w-4" /> Create New Resume
          </Link>
        </Button>
      </section>

      {/* Statistics cards (real database-derived) */}
      <section aria-label="Resume statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : stats.isError ? (
          <div className="sm:col-span-2 lg:col-span-4">
            <ErrorState message="Could not load dashboard statistics." onRetry={() => void stats.refetch()} />
          </div>
        ) : (
          [
            { label: 'Total resumes', value: String(stats.data?.total ?? 0), icon: FileText },
            { label: 'Completed resumes', value: String(stats.data?.completed ?? 0), icon: FileCheck2 },
            { label: 'Draft resumes', value: String(stats.data?.draft ?? 0), icon: FileEdit },
            {
              label: 'Last edited',
              value: stats.data?.lastEdited ? new Date(stats.data.lastEdited).toLocaleDateString() : 'Never',
              icon: Clock,
            },
          ].map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
                </div>
                <div className="rounded-md bg-primary-soft p-2.5 text-primary">
                  <Icon className="h-5 w-5" aria-hidden />
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      {/* Quick actions */}
      <section aria-label="Quick actions">
        <h2 className="mb-3 text-base font-semibold">Quick actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { to: '/resumes/new', icon: FilePlus2, title: 'Create a resume', desc: 'Start with an ATS template' },
            { to: '/profile', icon: UserRound, title: 'Edit profile', desc: 'Update master career info' },
            { to: '/templates', icon: LayoutTemplate, title: 'Browse templates', desc: 'Compare 6 ATS layouts' },
            { to: '/ats-checker', icon: ScanSearch, title: 'Check ATS score', desc: 'Analyze against a job post' },
          ].map(({ to, icon: Icon, title, desc }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="rounded-md bg-muted p-2 text-primary">
                <Icon className="h-4 w-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium">{title}</div>
                <div className="truncate text-xs text-muted-foreground">{desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent resumes / Onboarding empty state */}
      <section aria-label="Recent resumes">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent resumes</h2>
          {(recent.data?.total ?? 0) > 0 && (
            <Button variant="link" size="sm" asChild><Link to="/resumes">View all</Link></Button>
          )}
        </div>

        {recent.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72" />)}
          </div>
        ) : recent.isError ? (
          <ErrorState message="Could not load your resumes." onRetry={() => void recent.refetch()} />
        ) : (recent.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={FilePlus2}
            title="Welcome to CVForge"
            description="Create your first ATS-friendly resume or fill out your career profile so you can reuse your experience across multiple job applications."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild><Link to="/resumes/new">Create Your First Resume</Link></Button>
                <Button variant="outline" asChild><Link to="/profile">Complete Your Profile</Link></Button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.data!.items.map((r) => <ResumeCard key={r.id} resume={r} />)}
          </div>
        )}
      </section>
    </div>
  )
}
