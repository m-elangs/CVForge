import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive, ArchiveRestore, Copy, Download, Eye, History, Pencil, Star, Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, Badge } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog, Field } from '@/components/common/common'
import { ResumeDocument } from '@/components/resume/ResumeDocument'
import { ResumePreview } from '@/components/resume/ResumePreview'
import type { Resume } from '@/types/resume'
import { getTemplate } from '@/features/templates/catalog'
import { computeCompleteness } from '@/features/resumes/completeness'
import { renameSchema } from '@/lib/validations/resume'
import {
  useDeleteResume, useDuplicateResume, useRenameResume, useSetDefault, useSetStatus,
} from '@/hooks/queries'

const statusTone = {
  draft: 'warning',
  completed: 'success',
  archived: 'neutral',
} as const

export function ResumeCard({ resume }: { resume: Resume }) {
  const duplicate = useDuplicateResume()
  const rename = useRenameResume()
  const del = useDeleteResume()
  const setStatus = useSetStatus()
  const setDefault = useSetDefault()

  const [previewOpen, setPreviewOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [titleInput, setTitleInput] = useState(resume.title)
  const [titleError, setTitleError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const template = getTemplate(resume.settings.templateSlug)
  const comp = computeCompleteness(resume.content)

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = renameSchema.safeParse({ title: titleInput })
    if (!parsed.success) { setTitleError(parsed.error.issues[0]?.message ?? 'Invalid title'); return }
    setTitleError(null)
    await rename.mutateAsync({ id: resume.id, title: parsed.data.title })
    setRenameOpen(false)
  }

  const handleDownload = async () => {
    if (!comp.exportReady) {
      toast.error(comp.exportBlockers[0] ?? 'Add more content before exporting.')
      return
    }
    setExporting(true)
    try {
      const { downloadResumePdf } = await import('@/lib/pdf/export')
      const name = await downloadResumePdf({
        content: resume.content, settings: resume.settings, language: resume.language, title: resume.title,
      })
      toast.success(`Downloaded ${name}`)
    } catch {
      toast.error('Failed to export PDF.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <Card className="flex flex-col overflow-hidden transition-colors hover:border-primary/40">
        {/* Live miniature A4 thumbnail */}
        <Link
          to={`/resumes/${resume.id}/edit`}
          className="relative flex h-44 items-start justify-center overflow-hidden border-b border-border bg-muted p-3"
          aria-label={`Open ${resume.title} in editor`}
        >
          <div className="pointer-events-none select-none overflow-hidden rounded-sm shadow-sm">
            <ResumeDocument content={resume.content} settings={resume.settings} language={resume.language} scale={0.22} />
          </div>
          {resume.isDefault && (
            <Badge tone="primary" className="absolute right-2 top-2">
              <Star className="h-3 w-3 fill-current" /> Default
            </Badge>
          )}
        </Link>

        <CardContent className="flex flex-1 flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link to={`/resumes/${resume.id}/edit`} className="block truncate font-semibold hover:text-primary">
                {resume.title}
              </Link>
              <p className="truncate text-xs text-muted-foreground">
                {resume.targetPosition || 'No target role'}{resume.targetCompany ? ` · ${resume.targetCompany}` : ''}
              </p>
            </div>
            <Badge tone={statusTone[resume.status]}>{resume.status}</Badge>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{template.name}</span>
            <span>Updated {new Date(resume.updatedAt).toLocaleDateString()}</span>
          </div>

          <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-border pt-3">
            <Button size="sm" asChild>
              <Link to={`/resumes/${resume.id}/edit`}>Edit</Link>
            </Button>
            <Button size="icon" variant="ghost" aria-label="Preview resume" title="Preview" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Download PDF" title="Download PDF" loading={exporting} onClick={() => void handleDownload()}>
              <Download className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Duplicate resume" title="Duplicate" loading={duplicate.isPending} onClick={() => duplicate.mutate(resume.id)}>
              <Copy className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Rename resume" title="Rename" onClick={() => { setTitleInput(resume.title); setTitleError(null); setRenameOpen(true) }}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Version history" title="Version history" asChild>
              <Link to={`/resumes/${resume.id}/versions`}><History className="h-4 w-4" /></Link>
            </Button>
            {resume.status !== 'archived' && !resume.isDefault && (
              <Button size="icon" variant="ghost" aria-label="Set as default" title="Set as default" onClick={() => setDefault.mutate(resume.id)}>
                <Star className="h-4 w-4" />
              </Button>
            )}
            <Button
              size="icon" variant="ghost"
              aria-label={resume.status === 'archived' ? 'Restore from archive' : 'Archive resume'}
              title={resume.status === 'archived' ? 'Restore' : 'Archive'}
              onClick={() => setStatus.mutate({ id: resume.id, status: resume.status === 'archived' ? 'draft' : 'archived' })}
            >
              {resume.status === 'archived' ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </Button>
            <Button size="icon" variant="ghost" className="ml-auto text-destructive hover:text-destructive" aria-label="Delete resume" title="Delete" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent wide>
          <DialogTitle>{resume.title}</DialogTitle>
          <DialogDescription>{template.name} · {comp.percent}% complete</DialogDescription>
          <div className="mt-4 h-[70vh]">
            <ResumePreview content={resume.content} settings={resume.settings} language={resume.language} className="h-full" />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogTitle>Rename resume</DialogTitle>
          <form onSubmit={(e) => void handleRename(e)} className="mt-4 space-y-4">
            <Field label="Resume title" htmlFor={`rename-${resume.id}`} error={titleError ?? undefined}>
              <Input id={`rename-${resume.id}`} value={titleInput} onChange={(e) => setTitleInput(e.target.value)} autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRenameOpen(false)}>Cancel</Button>
              <Button type="submit" loading={rename.isPending}>Save title</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen} onOpenChange={setDeleteOpen} destructive
        title="Delete resume?"
        description={`"${resume.title}" and all of its version history and ATS reports will be permanently deleted.`}
        confirmLabel="Delete permanently"
        loading={del.isPending}
        onConfirm={async () => { await del.mutateAsync(resume.id); setDeleteOpen(false) }}
      />
    </>
  )
}
