import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilePlus2, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/common/common'
import { ResumeCard } from '@/components/dashboard/ResumeCard'
import { useResumeList } from '@/hooks/queries'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { ResumeSort } from '@/services/resumes'
import type { ResumeStatus } from '@/types/resume'

const PAGE_SIZE = 12

export function ResumesPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ResumeStatus | 'all'>('all')
  const [sort, setSort] = useState<ResumeSort>('updated_desc')
  const [page, setPage] = useState(0)

  const debouncedSearch = useDebouncedValue(search, 300)
  const query = useResumeList({
    search: debouncedSearch,
    status,
    sort,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  })

  const total = query.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <PageHeader
        title="My Resumes"
        description="Maintain tailored resumes for different roles. Duplicating a resume creates a completely independent copy."
        actions={
          <Button asChild>
            <Link to="/resumes/new"><FilePlus2 className="h-4 w-4" /> Create Resume</Link>
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input
            aria-label="Search resumes"
            placeholder="Search by title, target role, or company…"
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
          />
        </div>
        <div className="sm:col-span-3">
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => { setStatus(e.target.value as ResumeStatus | 'all'); setPage(0) }}
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
        <div className="sm:col-span-3">
          <Select
            aria-label="Sort resumes"
            value={sort}
            onChange={(e) => { setSort(e.target.value as ResumeSort); setPage(0) }}
          >
            <option value="updated_desc">Last modified (newest)</option>
            <option value="updated_asc">Last modified (oldest)</option>
            <option value="title_asc">Title (A–Z)</option>
          </Select>
        </div>
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72" />)}
        </div>
      ) : query.isError ? (
        <ErrorState message="Could not load resumes." onRetry={() => void query.refetch()} />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          title={search || status !== 'all' ? 'No matching resumes' : 'No resumes yet'}
          description={
            search || status !== 'all'
              ? 'Try clearing your search or status filter.'
              : 'Create your first resume tailored to your target role.'
          }
          action={
            search || status !== 'all' ? (
              <Button variant="outline" onClick={() => { setSearch(''); setStatus('all'); setPage(0) }}>
                Reset filters
              </Button>
            ) : (
              <Button asChild><Link to="/resumes/new">Create Your First Resume</Link></Button>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {query.data!.items.map((r) => <ResumeCard key={r.id} resume={r} />)}
          </div>
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
              <span>Page {page + 1} of {totalPages} ({total} total)</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
