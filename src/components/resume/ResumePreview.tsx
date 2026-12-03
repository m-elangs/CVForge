import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Printer, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ResumeDocument } from './ResumeDocument'
import type { ResumeContent, ResumeSettings } from '@/types/resume'
import type { DocLanguage } from '@/features/templates/docModel'
import { PAGE_W_PT, PT_TO_PX } from '@/features/templates/layout'

const ZOOM_STEPS = [0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5]
const PAGE_W_PX = PAGE_W_PT * PT_TO_PX

export function ResumePreview({
  content, settings, language = 'en', className, showPrint = true,
}: {
  content: ResumeContent; settings: ResumeSettings; language?: DocLanguage; className?: string; showPrint?: boolean
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pageEls = useRef<Map<number, HTMLDivElement>>(new Map())
  const [fit, setFit] = useState(true)
  const [manual, setManual] = useState(0.75)
  const [fitScale, setFitScale] = useState(0.6)
  const [pageCount, setPageCount] = useState(1)
  const [current, setCurrent] = useState(0)

  // Fit-to-width scale, tracked with a ResizeObserver.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => setFitScale(Math.max(0.3, Math.min(1.25, (el.clientWidth - 32) / PAGE_W_PX)))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const scale = fit ? fitScale : manual

  const zoomBy = (dir: 1 | -1) => {
    setFit(false)
    const base = fit ? fitScale : manual
    const next = dir === 1 ? ZOOM_STEPS.find((z) => z > base + 0.01) ?? ZOOM_STEPS.at(-1)! : [...ZOOM_STEPS].reverse().find((z) => z < base - 0.01) ?? ZOOM_STEPS[0]!
    setManual(next)
  }

  // Track which page is most visible for the page indicator.
  useEffect(() => {
    const root = scrollRef.current
    if (!root) return
    const onScroll = () => {
      const mid = root.getBoundingClientRect().top + root.clientHeight / 3
      let best = 0
      pageEls.current.forEach((el, i) => { if (el.getBoundingClientRect().top <= mid) best = Math.max(best, i) })
      setCurrent(best)
    }
    onScroll()
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => root.removeEventListener('scroll', onScroll)
  }, [pageCount, scale])

  const goTo = (i: number) => {
    const clamped = Math.max(0, Math.min(pageCount - 1, i))
    pageEls.current.get(clamped)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const setRef = useCallback((el: HTMLDivElement | null, i: number) => {
    if (el) pageEls.current.set(i, el)
    else pageEls.current.delete(i)
  }, [])

  return (
    <div className={`flex min-h-0 flex-col rounded-lg border border-border bg-muted ${className ?? ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2" role="toolbar" aria-label="Preview controls">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => zoomBy(-1)}><ZoomOut className="h-4 w-4" /></Button>
          <span className="w-12 text-center text-xs tabular-nums" aria-live="polite">{Math.round(scale * 100)}%</span>
          <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => zoomBy(1)}><ZoomIn className="h-4 w-4" /></Button>
          <Button variant={fit ? 'secondary' : 'ghost'} size="sm" onClick={() => setFit(true)} aria-pressed={fit}>
            <Maximize2 className="h-3.5 w-3.5" /> Fit
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Previous page" disabled={current <= 0} onClick={() => goTo(current - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-xs tabular-nums" data-testid="page-indicator">Page {Math.min(current + 1, pageCount)} / {pageCount}</span>
          <Button variant="ghost" size="icon" aria-label="Next page" disabled={current >= pageCount - 1} onClick={() => goTo(current + 1)}><ChevronRight className="h-4 w-4" /></Button>
          {showPrint && (
            <Button variant="outline" size="sm" className="ml-1" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          )}
        </div>
      </div>
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto p-4" tabIndex={0} aria-label="Resume preview (A4 pages)">
        <div data-print-root data-testid="resume-pages" className="mx-auto flex w-max flex-col gap-4">
          <ResumeDocument content={content} settings={settings} language={language} scale={scale} onPageCount={setPageCount} pageRefs={setRef} />
        </div>
      </div>
    </div>
  )
}
