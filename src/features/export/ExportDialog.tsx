import { useEffect, useState } from 'react'
import { AlertTriangle, Download, ExternalLink, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/common/common'
import type { ResumeContent, ResumeSettings } from '@/types/resume'
import type { DocLanguage } from '@/features/templates/docModel'
import { computeCompleteness } from '@/features/resumes/completeness'
import { buildPdfFilename } from '@/lib/pdf/filename'

export function ExportDialog({
  open, onOpenChange, title, content, settings, language = 'en', onBeforeExport, onExported,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  content: ResumeContent
  settings: ResumeSettings
  language?: DocLanguage
  onBeforeExport?: () => Promise<void>
  onExported?: () => void
}) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const check = computeCompleteness(content)
  const filename = buildPdfFilename({ fullName: content.personal.fullName, title })

  useEffect(() => {
    if (!open || !check.exportReady) {
      setPdfUrl(null)
      setError(null)
      return
    }
    let cancelled = false
    let url: string | null = null
    setGenerating(true)
    setError(null)

    void (async () => {
      try {
        if (onBeforeExport) await onBeforeExport()
        const { generateResumePdfBlob } = await import('@/lib/pdf/export')
        const blob = await generateResumePdfBlob({ content, settings, language, title })
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPdfUrl(url)
      } catch {
        if (!cancelled) setError('Could not render PDF preview. You can still try downloading or printing.')
      } finally {
        if (!cancelled) setGenerating(false)
      }
    })()

    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, check.exportReady, content, settings, language, title, onBeforeExport])

  const handleDownload = async () => {
    setDownloading(true)
    try {
      if (onBeforeExport) await onBeforeExport()
      const { downloadResumePdf } = await import('@/lib/pdf/export')
      const name = await downloadResumePdf({ content, settings, language, title })
      toast.success(`Downloaded ${name}`)
      onExported?.()
    } catch {
      toast.error('Failed to generate PDF. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide>
        <DialogTitle>Export Resume to PDF</DialogTitle>
        <DialogDescription>
          ATS-friendly A4 PDF with selectable text and active hyperlinks. Filename: <code>{filename}</code>
        </DialogDescription>

        {!check.exportReady ? (
          <div role="alert" className="mt-4 rounded-md border border-warning/40 bg-warning/10 p-4">
            <div className="flex items-center gap-2 font-medium text-warning">
              <AlertTriangle className="h-4 w-4" aria-hidden /> Add more content before exporting
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground">
              {check.exportBlockers.map((b) => <li key={b}>{b}</li>)}
            </ul>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void handleDownload()} loading={downloading}>
                  <Download className="h-4 w-4" /> Download PDF
                </Button>
                {pdfUrl && (
                  <Button variant="outline" asChild>
                    <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" /> Open PDF in new tab
                    </a>
                  </Button>
                )}
                <Button variant="outline" onClick={() => { onOpenChange(false); setTimeout(() => window.print(), 150) }}>
                  <Printer className="h-4 w-4" /> Print resume
                </Button>
              </div>
              <span className="text-xs text-muted-foreground">A4 · Selectable text · No rasterization</span>
            </div>

            {generating && <Spinner label="Generating PDF preview" />}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {pdfUrl && !generating && (
              <iframe
                src={pdfUrl}
                title="PDF preview"
                className="h-[60vh] w-full rounded-md border border-border bg-muted"
              />
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
