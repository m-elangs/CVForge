import { describe, expect, it } from 'vitest'
import { compareContent, compareVersions, planRestore } from '@/features/versions/compare'
import { cloneContent, DEFAULT_SETTINGS, sectionFactories } from '@/lib/utilities/resume'
import type { ResumeVersion } from '@/types/resume'
import { sampleContent } from './fixtures'

const version = (n: number, content = sampleContent()): ResumeVersion => ({
  id: `v${n}`, resumeId: 'r1', versionNumber: n, content, settings: DEFAULT_SETTINGS,
  changeDescription: `v${n}`, createdAt: new Date(2026, 0, n).toISOString(),
})

describe('version comparison', () => {
  it('reports no changes for identical content', () => {
    expect(compareContent(sampleContent(), sampleContent())).toEqual([])
  })
  it('detects modified summary and personal fields', () => {
    const a = sampleContent()
    const b = cloneContent(a)
    b.summary = 'New summary'
    b.personal.phone = ''
    const ch = compareContent(a, b)
    expect(ch.find((c) => c.label === 'Summary')?.kind).toBe('modified')
    expect(ch.find((c) => c.label === 'Phone')?.kind).toBe('removed')
  })
  it('detects added and removed entries', () => {
    const a = sampleContent()
    const b = cloneContent(a)
    b.experience.push({ ...sectionFactories.experience(), id: 'new', title: 'Lead', company: 'X' })
    b.education = []
    const ch = compareContent(a, b)
    expect(ch.find((c) => c.kind === 'added' && c.section === 'Work experience')?.label).toBe('Lead at X')
    expect(ch.find((c) => c.kind === 'removed' && c.section === 'Education')).toBeTruthy()
  })
  it('detects field-level edits inside an entry', () => {
    const a = sampleContent()
    const b = cloneContent(a)
    b.experience[0]!.company = 'NewCo'
    const ch = compareContent(a, b)
    expect(ch).toHaveLength(1)
    expect(ch[0]).toMatchObject({ kind: 'modified', before: 'Acme Corp', after: 'NewCo' })
  })
  it('detects reordering and design changes', () => {
    const a = sampleContent()
    const b = cloneContent(a)
    b.experience.reverse()
    expect(compareContent(a, b).some((c) => c.label === 'Order')).toBe(true)
    const ch = compareContent(a, a, DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, templateSlug: 'graduate' })
    expect(ch[0]).toMatchObject({ section: 'Design', label: 'Template' })
  })
  it('compares version records', () => {
    const b = sampleContent()
    b.summary = 'Changed'
    expect(compareVersions(version(1), version(2, b)).length).toBe(1)
  })
})

describe('version restoration', () => {
  it('produces a NEW version number and leaves history untouched', () => {
    const old = sampleContent()
    old.summary = 'Original summary'
    const history = [version(1, old), version(2), version(3)]
    const snapshotOfHistory = JSON.stringify(history)
    const plan = planRestore(history, history[0]!)
    expect(plan.nextVersionNumber).toBe(4)
    expect(plan.description).toBe('Restored from version 1')
    expect(plan.content.summary).toBe('Original summary')
    expect(JSON.stringify(history)).toBe(snapshotOfHistory)
  })
  it('returns a deep copy so edits to the restored content cannot alter the snapshot', () => {
    const v = version(1)
    const plan = planRestore([v], v)
    plan.content.summary = 'mutated'
    expect(v.content.summary).not.toBe('mutated')
  })
})
