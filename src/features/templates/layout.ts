import type { DocBlock } from './docModel'
import type { TemplateStyle } from './catalog'

/** A4 geometry in CSS points. Both the HTML preview and the PDF use the same values. */
export const PAGE_W_PT = 595.28
export const PAGE_H_PT = 841.89
export const MARGIN_X_PT = 42
export const MARGIN_Y_PT = 40
export const PT_TO_PX = 96 / 72

export const CONTENT_W_PT = PAGE_W_PT - MARGIN_X_PT * 2
export const CONTENT_H_PT = PAGE_H_PT - MARGIN_Y_PT * 2

export const FONT_STACK = {
  serif: '"Times New Roman", Times, "Liberation Serif", serif',
  sans: 'Arial, Helvetica, "Liberation Sans", sans-serif',
} as const

/** PDF built-in (base-14) font names — always available in every PDF reader. */
export const PDF_FONTS = {
  serif: { regular: 'Times-Roman', bold: 'Times-Bold', italic: 'Times-Italic' },
  sans: { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' },
} as const

/** Vertical gap (pt) before a block, given what precedes it. Shared by preview and PDF. */
export function blockGap(prev: DocBlock | undefined, cur: DocBlock, style: TemplateStyle): number {
  if (!prev) return 0
  const afterHeading = prev.type === 'heading'
  switch (cur.type) {
    case 'header': return 0
    case 'heading': return prev.type === 'header' ? style.sectionGap - 2 : style.sectionGap
    case 'entryHead': return afterHeading ? 5 : 7
    case 'bullet': return 2
    case 'para': return afterHeading ? 5 : 4
    case 'skillGroup': return afterHeading ? 5 : 2.5
    case 'line': return afterHeading ? 5 : 3
  }
}

export const keepsWithNext = (b: DocBlock): boolean => b.type === 'heading' || b.type === 'entryHead' || b.type === 'header'

export interface Measured { height: number; gap: number; keepWithNext: boolean }

/**
 * Greedy pagination. Blocks that must stay with their successor (headings, entry headers)
 * are grouped into atoms so a heading is never stranded at the bottom of a page.
 * Returns arrays of block indices per page. All inputs are in the same unit (px).
 */
export function paginate(items: Measured[], pageHeight: number): number[][] {
  const pages: number[][] = [[]]
  let used = 0

  // Build atoms.
  const atoms: number[][] = []
  let cur: number[] = []
  items.forEach((it, i) => {
    cur.push(i)
    if (!it.keepWithNext || i === items.length - 1) { atoms.push(cur); cur = [] }
  })
  if (cur.length) atoms.push(cur)

  const place = (idx: number, startOfPage: boolean) => {
    const it = items[idx]!
    const add = (startOfPage ? 0 : it.gap) + it.height
    pages[pages.length - 1]!.push(idx)
    used += add
  }
  const newPage = () => { pages.push([]); used = 0 }

  for (const atom of atoms) {
    const pageEmpty = pages[pages.length - 1]!.length === 0
    const atomHeight = atom.reduce((s, idx, k) => s + items[idx]!.height + (k === 0 && pageEmpty ? 0 : items[idx]!.gap), 0)
    if (used + atomHeight <= pageHeight) {
      atom.forEach((idx) => place(idx, pages[pages.length - 1]!.length === 0))
      continue
    }
    if (!pageEmpty) newPage()
    if (atomHeight <= pageHeight) {
      atom.forEach((idx) => place(idx, pages[pages.length - 1]!.length === 0))
      continue
    }
    // Atom taller than a page (pathological): place item by item.
    for (const idx of atom) {
      const first = pages[pages.length - 1]!.length === 0
      const it = items[idx]!
      if (!first && used + it.gap + it.height > pageHeight) newPage()
      place(idx, pages[pages.length - 1]!.length === 0)
    }
  }
  return pages.filter((p, i) => p.length > 0 || i === 0)
}
