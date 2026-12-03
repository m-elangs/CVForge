import type { ResumeContent } from '@/types/resume'
import { hasText, pruneContent } from '@/lib/utilities/resume'

export interface Completeness {
  /** 0–100 */
  percent: number
  missing: string[]
  /** Enough content to export a meaningful PDF. */
  exportReady: boolean
  exportBlockers: string[]
}

export function computeCompleteness(raw: ResumeContent): Completeness {
  const c = pruneContent(raw)
  const parts: { label: string; weight: number; ok: boolean }[] = [
    { label: 'Full name', weight: 10, ok: hasText(c.personal.fullName) },
    { label: 'Email', weight: 10, ok: hasText(c.personal.email) },
    { label: 'Phone', weight: 5, ok: hasText(c.personal.phone) },
    { label: 'Location', weight: 5, ok: hasText(c.personal.location) },
    { label: 'Professional summary', weight: 15, ok: c.summary.trim().length >= 50 },
    { label: 'Work experience', weight: 20, ok: c.experience.length > 0 },
    { label: 'Education', weight: 15, ok: c.education.length > 0 },
    { label: 'Skills', weight: 15, ok: c.skills.length >= 3 },
    { label: 'Projects', weight: 5, ok: c.projects.length > 0 },
  ]
  const total = parts.reduce((s, p) => s + p.weight, 0)
  const earned = parts.filter((p) => p.ok).reduce((s, p) => s + p.weight, 0)

  const blockers: string[] = []
  if (!hasText(c.personal.fullName)) blockers.push('Add your full name.')
  if (!hasText(c.personal.email) && !hasText(c.personal.phone)) blockers.push('Add an email address or phone number.')
  if (c.experience.length + c.education.length + c.projects.length === 0)
    blockers.push('Add at least one experience, education or project entry.')
  const textLength = [
    c.summary,
    ...c.experience.map((e) => e.responsibilities + e.achievements),
    ...c.education.map((e) => e.degree + e.institution),
    ...c.projects.map((p) => p.description),
    ...c.skills.map((s) => s.name),
  ].join('').length
  if (textLength < 80) blockers.push('Add more content — the resume is nearly empty.')

  return {
    percent: Math.round((earned / total) * 100),
    missing: parts.filter((p) => !p.ok).map((p) => p.label),
    exportReady: blockers.length === 0,
    exportBlockers: blockers,
  }
}
