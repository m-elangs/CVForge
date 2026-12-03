import { describe, expect, it } from 'vitest'
import {
  cloneContent, emptyContent, formatMonth, formatRange, groupSkills, moveItem, normalizeContent,
  pruneContent, sectionFactories, toBullets,
} from '@/lib/utilities/resume'
import { buildBlocks, blocksToText } from '@/features/templates/docModel'
import { TEMPLATES, getTemplate } from '@/features/templates/catalog'
import { buildPdfFilename } from '@/lib/pdf/filename'
import { computeCompleteness } from '@/features/resumes/completeness'
import { sampleContent } from './fixtures'

describe('resume data transformations', () => {
  it('normalizes partial / hostile JSON into a complete model', () => {
    const c = normalizeContent({ summary: 5, personal: { fullName: 'A', email: 42 }, experience: [{ title: 'Dev', bogus: 1 }, null] })
    expect(c.summary).toBe('')
    expect(c.personal.fullName).toBe('A')
    expect(c.personal.email).toBe('')
    expect(c.experience[0]?.title).toBe('Dev')
    expect(c.experience[0]?.id).toBeTruthy()
    expect(c.skills).toEqual([])
  })
  it('returns an empty model for non-objects', () => {
    expect(normalizeContent(null)).toEqual(emptyContent())
  })
  it('splits bullets and strips markers', () => {
    expect(toBullets('- one\n• two\n\n  * three  ')).toEqual(['one', 'two', 'three'])
  })
  it('formats dates', () => {
    expect(formatMonth('2023-04')).toBe('Apr 2023')
    expect(formatRange('2020-01', '', true)).toBe('Jan 2020 – Present')
    expect(formatRange('2020-01', '2021-02')).toBe('Jan 2020 – Feb 2021')
    expect(formatRange('', '')).toBe('')
  })
  it('groups skills by category in first-seen order and skips blanks', () => {
    const g = groupSkills([
      { id: '1', name: 'React', category: 'Frontend', level: '' },
      { id: '2', name: 'Go', category: 'Backend', level: '' },
      { id: '3', name: 'CSS', category: 'Frontend', level: '' },
      { id: '4', name: ' ', category: 'Frontend', level: '' },
    ])
    expect(g.map((x) => x.category)).toEqual(['Frontend', 'Backend'])
    expect(g[0]?.skills.map((s) => s.name)).toEqual(['React', 'CSS'])
  })
  it('reorders items immutably', () => {
    const a = [1, 2, 3]
    expect(moveItem(a, 0, 2)).toEqual([2, 3, 1])
    expect(a).toEqual([1, 2, 3])
    expect(moveItem(a, 0, 9)).toBe(a)
  })
  it('prunes blank entries', () => {
    const c = emptyContent()
    c.experience.push(sectionFactories.experience())
    c.skills.push(sectionFactories.skill())
    const p = pruneContent(c)
    expect(p.experience).toHaveLength(0)
    expect(p.skills).toHaveLength(0)
  })
  it('clones content so resumes never share references (duplicate independence)', () => {
    const a = sampleContent()
    const b = cloneContent(a)
    b.experience[0]!.title = 'Changed'
    b.personal.fullName = 'Other'
    expect(a.experience[0]!.title).not.toBe('Changed')
    expect(a.personal.fullName).toBe('Jane Doe')
  })
})

describe('document model', () => {
  it('produces the same blocks across templates apart from ordering', () => {
    const content = sampleContent()
    for (const t of TEMPLATES) {
      const text = blocksToText(buildBlocks(content, t))
      expect(text).toContain('Jane Doe')
      expect(text).toContain('Built a hiring platform')
      expect(text).toContain('EDUCATION')
    }
  })
  it('puts skills before experience in the technical template', () => {
    const text = blocksToText(buildBlocks(sampleContent(), getTemplate('technical-resume')))
    expect(text.indexOf('SKILLS')).toBeLessThan(text.indexOf('WORK EXPERIENCE'))
  })
  it('puts education first in the graduate template', () => {
    const text = blocksToText(buildBlocks(sampleContent(), getTemplate('graduate')))
    expect(text.indexOf('EDUCATION')).toBeLessThan(text.indexOf('WORK EXPERIENCE'))
  })
  it('localises headings', () => {
    const text = blocksToText(buildBlocks(sampleContent(), getTemplate('classic-professional'), 'id'))
    expect(text).toContain('PENGALAMAN KERJA')
  })
  it('omits empty sections', () => {
    const c = emptyContent()
    c.personal.fullName = 'Only Name'
    const text = blocksToText(buildBlocks(c, getTemplate('classic-professional')))
    expect(text).not.toContain('EDUCATION')
  })
})

describe('pdf filename', () => {
  it('builds the documented example', () => {
    expect(buildPdfFilename({ fullName: 'John Doe', title: 'Web Developer Resume' })).toBe('John_Doe_Web_Developer_CV.pdf')
  })
  it('strips diacritics, symbols and path characters', () => {
    expect(buildPdfFilename({ fullName: 'José Ñandú/../x', title: 'R&D: Lead' })).toBe('Jose_Nandu_x_R_D_Lead_CV.pdf')
  })
  it('falls back when empty', () => {
    expect(buildPdfFilename({})).toBe('CVForge_Resume.pdf')
  })
})

describe('completeness', () => {
  it('is empty and not export-ready for a new resume', () => {
    const r = computeCompleteness(emptyContent())
    expect(r.percent).toBe(0)
    expect(r.exportReady).toBe(false)
    expect(r.exportBlockers.length).toBeGreaterThan(0)
  })
  it('is high and export-ready for a full resume', () => {
    const r = computeCompleteness(sampleContent())
    expect(r.percent).toBeGreaterThanOrEqual(90)
    expect(r.exportReady).toBe(true)
  })
})
