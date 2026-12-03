import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { ResumeContent, ResumeSettings } from '@/types/resume'
import { getTemplate, type TemplateDefinition } from '@/features/templates/catalog'
import { buildBlocks, type ContactItem, type DocBlock, type DocLanguage } from '@/features/templates/docModel'
import {
  CONTENT_H_PT, CONTENT_W_PT, FONT_STACK, MARGIN_X_PT, MARGIN_Y_PT, PAGE_H_PT, PAGE_W_PT, PT_TO_PX,
  blockGap, keepsWithNext, paginate,
} from '@/features/templates/layout'

interface Ctx { template: TemplateDefinition; size: number; accent: string }

const safeHref = (href?: string): string | undefined =>
  href && /^(https?:\/\/|mailto:)/i.test(href) ? href : undefined

function Link({ item, children }: { item: ContactItem; children?: ReactNode }) {
  const href = safeHref(item.href)
  if (!href) return <>{children ?? item.text}</>
  return <a href={href} target="_blank" rel="noopener noreferrer">{children ?? item.text}</a>
}

function headingStyle(ctx: Ctx): CSSProperties {
  const { style } = ctx.template
  const base: CSSProperties = {
    fontWeight: 700, fontSize: ctx.size * 1.05, color: style.accentHeadings ? ctx.accent : '#111', margin: 0,
  }
  switch (style.headingStyle) {
    case 'rule': return { ...base, textTransform: 'uppercase', borderBottom: '0.75pt solid #333', paddingBottom: 2, letterSpacing: '0.04em' }
    case 'caps': return { ...base, textTransform: 'uppercase', letterSpacing: '0.12em' }
    case 'bar': return { ...base, borderLeft: `3pt solid ${ctx.accent}`, paddingLeft: 6 }
    default: return base
  }
}

function renderBlock(b: DocBlock, ctx: Ctx): ReactNode {
  const { style } = ctx.template
  switch (b.type) {
    case 'header':
      return (
        <header style={{ textAlign: style.headerAlign }}>
          {b.name && <h1 style={{ margin: 0, fontSize: style.nameSize * (ctx.size / style.baseSize), fontWeight: 700, lineHeight: 1.15 }}>{b.name}</h1>}
          {b.title && <div style={{ fontSize: ctx.size * 1.15, marginTop: 2 }}>{b.title}</div>}
          {b.contacts.length > 0 && (
            <div style={{ marginTop: 4 }}>
              {b.contacts.map((c, i) => (
                <span key={`${c.text}-${i}`}>
                  {i > 0 && <span aria-hidden> | </span>}
                  <Link item={c} />
                </span>
              ))}
            </div>
          )}
        </header>
      )
    case 'heading':
      return <h2 style={headingStyle(ctx)}>{b.text}</h2>
    case 'entryHead':
      return (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            {b.primary && <span style={{ fontWeight: 700 }}>{b.primary}</span>}
            {b.primary && b.secondary && <span>{', '}</span>}
            {b.secondary && <span>{b.secondary}</span>}
            {b.extra && <span style={{ fontStyle: 'italic' }}>{` (${b.extra})`}</span>}
            {b.links.map((l, i) => (
              <span key={i}>{' — '}<Link item={l} /></span>
            ))}
          </div>
          {b.dates && <div style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{b.dates}</div>}
        </div>
      )
    case 'bullet':
      return (
        <ul style={{ margin: 0, paddingLeft: 14 }}>
          <li style={{ listStyleType: 'disc' }}>{b.text}</li>
        </ul>
      )
    case 'para':
      return <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{b.text}</p>
    case 'skillGroup':
      return (
        <div>
          {b.label && <span style={{ fontWeight: 700 }}>{b.label}: </span>}
          <span>{b.items}</span>
        </div>
      )
    case 'line':
      return (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            {b.text}
            {b.link && <span>{' — '}<Link item={b.link} /></span>}
          </div>
          {b.dates && <div style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{b.dates}</div>}
        </div>
      )
  }
}

function pageStyle(ctx: Ctx): CSSProperties {
  const { style } = ctx.template
  return {
    padding: `${MARGIN_Y_PT}pt ${MARGIN_X_PT}pt`,
    fontFamily: FONT_STACK[style.fontFamily],
    fontSize: `${ctx.size}pt`,
    lineHeight: style.lineHeight,
    color: '#111',
  }
}

export interface ResumeDocumentProps {
  content: ResumeContent
  settings: ResumeSettings
  language?: DocLanguage
  /** Rendered scale of each page (1 = 100%). */
  scale?: number
  /** Called when the page count is known. */
  onPageCount?: (n: number) => void
  pageRefs?: (el: HTMLDivElement | null, index: number) => void
}

/**
 * Paginated A4 rendering of a resume. Blocks are measured in a hidden container that has the
 * exact content width, then packed into pages — so page breaks in the preview fall between blocks
 * (never through a line) and match the PDF closely.
 */
export const ResumeDocument = memo(function ResumeDocument({
  content, settings, language = 'en', scale = 1, onPageCount, pageRefs,
}: ResumeDocumentProps) {
  const template = getTemplate(settings.templateSlug)
  const ctx: Ctx = { template, size: template.style.baseSize * settings.fontScale, accent: settings.accentColor }
  const blocks = useMemo(() => buildBlocks(content, template, language), [content, template, language])
  const measureRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<number[][]>([blocks.map((_, i) => i)])

  useLayoutEffect(() => {
    const root = measureRef.current
    if (!root) return
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-block]'))
    const items = blocks.map((b, i) => ({
      height: nodes[i]?.offsetHeight ?? 0,
      gap: blockGap(blocks[i - 1], b, template.style) * PT_TO_PX,
      keepWithNext: keepsWithNext(b),
    }))
    const next = paginate(items, CONTENT_H_PT * PT_TO_PX)
    setPages((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [blocks, template, ctx.size])

  useLayoutEffect(() => { onPageCount?.(pages.length) }, [pages.length, onPageCount])

  const w = PAGE_W_PT * PT_TO_PX
  const h = PAGE_H_PT * PT_TO_PX

  return (
    <>
      {/* hidden measurer — same width & typography as a real page */}
      <div
        ref={measureRef} aria-hidden
        style={{ position: 'absolute', visibility: 'hidden', pointerEvents: 'none', left: -99999, top: 0, width: `${CONTENT_W_PT}pt`, ...pageStyle(ctx), padding: 0 }}
      >
        {blocks.map((b, i) => <div key={i} data-block>{renderBlock(b, ctx)}</div>)}
      </div>

      {pages.map((indices, pi) => (
        <div
          key={pi} data-page-wrapper data-page-index={pi}
          ref={(el) => pageRefs?.(el, pi)}
          style={{ width: w * scale, height: h * scale, flexShrink: 0 }}
        >
          <div data-page-scale style={{ width: PAGE_W_PT * PT_TO_PX, height: PAGE_H_PT * PT_TO_PX, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <div className="resume-page" style={{ ...pageStyle(ctx), width: `${PAGE_W_PT}pt`, height: `${PAGE_H_PT}pt` }}>
              {indices.map((bi, k) => {
                const b = blocks[bi]!
                const gap = k === 0 ? 0 : blockGap(blocks[indices[k - 1]!], b, template.style)
                return <div key={bi} style={{ marginTop: `${gap}pt` }}>{renderBlock(b, ctx)}</div>
              })}
            </div>
          </div>
        </div>
      ))}
    </>
  )
})
