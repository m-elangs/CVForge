import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Eye, GitCompare, History, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent } from '@/components/ui/card'
import { Select } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, Spinner } from '@/components/common/common'
import { ResumePreview } from '@/components/resume/ResumePreview'
import { compareVersions, type ChangeKind } from '@/features/versions/compare'
import { useRestoreVersion, useResume, useVersions } from '@/hooks/queries'
import type { ResumeVersion } from '@/types/resume'

const diffTone: Record<ChangeKind, 'success' | 'danger' | 'warning'> = {
  added: 'success',
  removed: 'danger',
  modified: 'warning',
}

export function VersionsPage() {
  const { id } = useParams<{ id: string }>()
  const resumeQuery = useResume(id)
  const versionsQuery = useVersions(id)
  const restore = useRestoreVersion()

  const [previewVersion, setPreviewVersion] = useState<ResumeVersion | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<ResumeVersion | null>(null)
  const [compareFromId, setCompareFromId] = useState<string>('')
  const [compareToId, setCompareToId] = useState<string>('')

  const versions = versionsQuery.data ?? []

  const effectiveTo = compareToId || versions[0]?.id || ''
  const effectiveFrom = compareFromId || versions[1]?.id || versions[0]?.id || ''

  const diff = useMemo(() => {
    const older = versions.find((v) => v.id === effectiveFrom)
    const newer = versions.find((v) => v.id === effectiveTo)
    if (!older || !newer || older.id === newer.id) return []
    return compareVersions(older, newer)
  }, [versions, effectiveFrom, effectiveTo])

  if (resumeQuery.isLoading || versionsQuery.isLoading) return <Spinner label="Loading version history" />
  if (resumeQuery.isError || versionsQuery.isError) {
    return (
      <ErrorState
        message="Could not load version history."
        onRetry={() => { void resumeQuery.refetch(); void versionsQuery.refetch() }}
      />
    )
  }

  const resume = resumeQuery.data!

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Version History — ${resume.title}`}
        description="Snapshots are append-only. Restoring an older version creates a new current version and preserves every historical record."
        actions={
          <Button variant="outline" asChild>
            <Link to={`/resumes/${resume.id}/edit`}><ArrowLeft className="h-4 w-4" /> Back to Editor</Link>
          </Button>
        }
      />

      {versions.length === 0 ? (
        <EmptyState
          icon={History}
          title="No versions recorded yet"
          description="Save a checkpoint in the resume editor to record a snapshot."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Version list */}
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-base font-semibold">Saved snapshots ({versions.length})</h2>
            {versions.map((v, idx) => (
              <Card key={v.id}>
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">Version {v.versionNumber}</span>
                        {idx === 0 && <Badge tone="primary">Latest</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(v.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{v.changeDescription || 'Checkpoint'}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setPreviewVersion(v)}>
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </Button>
                    {idx > 0 && (
                      <Button size="sm" variant="secondary" onClick={() => setRestoreTarget(v)}>
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Side-by-side comparison */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-primary" aria-hidden />
                  <h2 className="text-base font-semibold">Compare two versions</h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cmp-from" className="mb-1 block text-xs font-medium text-muted-foreground">Base (older)</label>
                    <Select id="cmp-from" value={effectiveFrom} onChange={(e) => setCompareFromId(e.target.value)}>
                      {versions.map((v) => (
                        <option key={v.id} value={v.id}>
                          v{v.versionNumber} — {v.changeDescription || 'Checkpoint'}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="cmp-to" className="mb-1 block text-xs font-medium text-muted-foreground">Target (newer)</label>
                    <Select id="cmp-to" value={effectiveTo} onChange={(e) => setCompareToId(e.target.value)}>
                      {versions.map((v) => (
                        <option key={v.id} value={v.id}>
                          v{v.versionNumber} — {v.changeDescription || 'Checkpoint'}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {effectiveFrom === effectiveTo ? (
                  <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                    Select two different versions above to inspect what was added, removed, or modified.
                  </p>
                ) : diff.length === 0 ? (
                  <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                    No differences found between these two snapshots.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {diff.map((ch, i) => (
                      <div key={i} className="rounded-md border border-border p-3 text-sm">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="font-medium">{ch.section} · {ch.label}</span>
                          <Badge tone={diffTone[ch.kind]}>{ch.kind}</Badge>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {ch.before && (
                            <div className="rounded bg-destructive/10 p-2 text-xs whitespace-pre-wrap">
                              <div className="mb-1 font-semibold text-destructive">Before</div>
                              {ch.before}
                            </div>
                          )}
                          {ch.after && (
                            <div className="rounded bg-success/10 p-2 text-xs whitespace-pre-wrap">
                              <div className="mb-1 font-semibold text-success">After</div>
                              {ch.after}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Preview historical snapshot */}
      <Dialog open={!!previewVersion} onOpenChange={(o) => !o && setPreviewVersion(null)}>
        <DialogContent wide>
          {previewVersion && (
            <>
              <DialogTitle>Version {previewVersion.versionNumber} Preview</DialogTitle>
              <DialogDescription>
                Saved {new Date(previewVersion.createdAt).toLocaleString()} · {previewVersion.changeDescription}
              </DialogDescription>
              <div className="mt-4 h-[70vh]">
                <ResumePreview
                  content={previewVersion.content}
                  settings={previewVersion.settings}
                  language={resume.language}
                  className="h-full"
                  showPrint={false}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm non-destructive restore */}
      <ConfirmDialog
        open={!!restoreTarget}
        onOpenChange={(o) => !o && setRestoreTarget(null)}
        title={`Restore version ${restoreTarget?.versionNumber ?? ''}?`}
        description="This will apply the selected snapshot as your current resume and create a brand-new version entry. No historical versions will be overwritten or deleted."
        confirmLabel="Restore version"
        loading={restore.isPending}
        onConfirm={async () => {
          if (!restoreTarget) return
          await restore.mutateAsync({ resumeId: resume.id, versionId: restoreTarget.id })
          setRestoreTarget(null)
        }}
      />
    </div>
  )
}
