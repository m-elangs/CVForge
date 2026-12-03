import { describe, expect, it } from 'vitest'
import { analyzeResume, scoreLabel, type AtsOptions } from '@/features/ats/engine'
import { analyzeKeywords, extractKeywords, stem, tokenize } from '@/features/ats/keywords'
import { getTemplate, templateTraits } from '@/features/templates/catalog'
import { emptyContent } from '@/lib/utilities/resume'
import { sampleContent } from './fixtures'

const opts = (extra: Partial<AtsOptions> = {}): AtsOptions => ({
  traits: templateTraits(getTemplate('classic-professional')), ...extra,
})

describe('ATS scoring', () => {
  it('labels scores per spec', () => {
    expect(scoreLabel(95)).toBe('Excellent')
    expect(scoreLabel(90)).toBe('Excellent')
    expect(scoreLabel(89)).toBe('Good')
    expect(scoreLabel(75)).toBe('Good')
    expect(scoreLabel(74)).toBe('Needs Improvement')
    expect(scoreLabel(60)).toBe('Needs Improvement')
    expect(scoreLabel(59)).toBe('Requires Attention')
  })
  it('scores an empty resume low with critical issues', () => {
    const r = analyzeResume(emptyContent(), opts())
    expect(r.overall).toBeLessThan(60)
    expect(r.label).toBe('Requires Attention')
    expect(r.checks.some((c) => c.status === 'critical')).toBe(true)
    expect(r.recommendations.length).toBeGreaterThan(0)
  })
  it('scores a strong resume highly', () => {
    const r = analyzeResume(sampleContent(), opts())
    expect(r.overall).toBeGreaterThanOrEqual(85)
    expect(r.checks.filter((c) => c.status === 'critical')).toHaveLength(0)
  })
  it('excludes keyword relevance and normalises weights when there is no job description', () => {
    const r = analyzeResume(sampleContent(), opts())
    const kw = r.categories.find((c) => c.id === 'keywords')
    expect(kw?.score).toBeNull()
    const applicable = r.categories.filter((c) => c.score !== null)
    const manual = Math.round(applicable.reduce((s, c) => s + (c.score ?? 0) * c.weight, 0) / applicable.reduce((s, c) => s + c.weight, 0))
    expect(r.overall).toBe(manual)
    expect(applicable.reduce((s, c) => s + c.weight, 0)).toBe(80)
  })
  it('includes keyword relevance (weight 20) with a job description', () => {
    const r = analyzeResume(sampleContent(), opts({ jobDescription: 'We need a React and TypeScript developer with Kubernetes and GraphQL skills.' }))
    const kw = r.categories.find((c) => c.id === 'keywords')
    expect(kw?.weight).toBe(20)
    expect(kw?.score).not.toBeNull()
    expect(r.keywords?.missing).toContain('kubernetes')
    expect(r.recommendations.join(' ')).toMatch(/never claim/i)
  })
  it('flags weak action verbs, long bullets and missing numbers', () => {
    const c = sampleContent()
    c.experience[0]!.responsibilities = '- Responsible for stuff\n- Worked on things\n- ' + 'x'.repeat(250)
    c.experience[0]!.achievements = ''
    c.experience[1]!.responsibilities = '- Helped customers'
    c.experience[1]!.achievements = ''
    const r = analyzeResume(c, opts())
    const status = (id: string) => r.checks.find((x) => x.id === id)?.status
    expect(status('content-weak-verbs')).toBe('warning')
    expect(status('content-bullet-length')).toBe('warning')
    expect(status('content-achievements')).not.toBe('pass')
  })
  it('flags roles without descriptions as critical', () => {
    const c = sampleContent()
    c.experience[0]!.responsibilities = ''
    c.experience[0]!.achievements = ''
    expect(analyzeResume(c, opts()).checks.find((x) => x.id === 'content-empty-desc')?.status).toBe('critical')
  })
  it('flags very short summaries', () => {
    const c = sampleContent()
    c.summary = 'Developer.'
    expect(analyzeResume(c, opts()).checks.find((x) => x.id === 'content-summary-length')?.status).toBe('warning')
  })
  it('flags emoji in contact info', () => {
    const c = sampleContent()
    c.personal.phone = '☎ +62 812 3456 7890'
    expect(analyzeResume(c, opts()).checks.find((x) => x.id === 'fmt-contact-text')?.status).toBe('warning')
  })
  it('flags inconsistent date formats in text', () => {
    const c = sampleContent()
    c.experience[0]!.responsibilities = '- Joined 01/2020\n- Promoted Mar 2021'
    expect(analyzeResume(c, opts()).checks.find((x) => x.id === 'content-dates')?.status).toBe('warning')
  })
  it('always carries the heuristic disclaimer', () => {
    expect(analyzeResume(sampleContent(), opts()).disclaimer).toMatch(/cannot predict/i)
  })
})

describe('keyword matching', () => {
  it('tokenizes tech tokens', () => {
    expect(tokenize('Experience with C++, C#, Node.js and CI/CD.')).toEqual(
      expect.arrayContaining(['c++', 'c#', 'node.js', 'ci/cd']),
    )
  })
  it('stems simple plurals', () => {
    expect(stem('databases')).toBe('database')
    expect(stem('testing')).toBe('test')
  })
  it('extracts non-stopword keywords weighted by frequency and known skills', () => {
    const k = extractKeywords('Looking for a Python engineer. Python, SQL and Docker required. You will work with the team.')
    expect(k[0]).toBe('python')
    expect(k).toEqual(expect.arrayContaining(['sql', 'docker']))
    expect(k).not.toContain('the')
    expect(k).not.toContain('with')
  })
  it('computes matched, missing and coverage', () => {
    const r = analyzeKeywords(sampleContent(), { jobDescription: 'React TypeScript Kubernetes GraphQL' })
    expect(r.matched).toEqual(expect.arrayContaining(['react', 'typescript']))
    expect(r.missing).toEqual(expect.arrayContaining(['kubernetes', 'graphql']))
    expect(r.coverage).toBe(50)
    expect(r.potentialMissingSkills).toEqual(expect.arrayContaining(['kubernetes']))
    expect(r.resumeSkills).toContain('React')
  })
  it('matches plural/singular variants', () => {
    const c = sampleContent()
    const r = analyzeKeywords(c, { jobDescription: 'Build APIs and databases with Docker' })
    expect(r.matched).toEqual(expect.arrayContaining(['docker']))
  })
})
