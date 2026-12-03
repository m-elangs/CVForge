import type { ResumeContent, ResumeSettings, ResumeVersion } from '@/types/resume'
import { normalizeContent, stableStringify } from '@/lib/utilities/resume'

export type ChangeKind = 'added' | 'removed' | 'modified'

export interface Change {
  section: string
  label: string
  kind: ChangeKind
  before: string
  after: string
}

type Rec = Record<string, unknown>

const FIELD_LABELS: Record<string, string> = {
  fullName: 'Full name', title: 'Title', email: 'Email', phone: 'Phone', location: 'Location',
  linkedin: 'LinkedIn', github: 'GitHub', portfolio: 'Portfolio', website: 'Website',
  company: 'Company', employmentType: 'Employment type', startDate: 'Start date', endDate: 'End date',
  current: 'Currently working', responsibilities: 'Responsibilities', achievements: 'Achievements',
  institution: 'Institution', degree: 'Degree', field: 'Field of study', gpa: 'GPA', description: 'Description',
  name: 'Name', role: 'Role', technologies: 'Technologies', githubUrl: 'GitHub URL', demoUrl: 'Demo URL',
  category: 'Category', level: 'Level', issuer: 'Issuer', issueDate: 'Issue date',
  expirationDate: 'Expiration date', credentialId: 'Credential ID', credentialUrl: 'Credential URL',
  date: 'Date', publisher: 'Publisher', url: 'URL', organization: 'Organization',
}

const ARRAY_SECTIONS: { key: keyof ResumeContent; label: string; nameOf: (e: Rec) => string }[] = [
  { key: 'experience', label: 'Work experience', nameOf: (e) => [e.title, e.company].filter(Boolean).join(' at ') },
  { key: 'education', label: 'Education', nameOf: (e) => [e.degree, e.institution].filter(Boolean).join(' — ') },
  { key: 'skills', label: 'Skills', nameOf: (e) => String(e.name ?? '') },
  { key: 'projects', label: 'Projects', nameOf: (e) => String(e.name ?? '') },
  { key: 'certifications', label: 'Certifications', nameOf: (e) => String(e.name ?? '') },
  { key: 'languages', label: 'Languages', nameOf: (e) => String(e.name ?? '') },
  { key: 'awards', label: 'Awards', nameOf: (e) => String(e.title ?? '') },
  { key: 'publications', label: 'Publications', nameOf: (e) => String(e.title ?? '') },
  { key: 'volunteer', label: 'Volunteer', nameOf: (e) => [e.role, e.organization].filter(Boolean).join(' at ') },
  { key: 'organizations', label: 'Organizations', nameOf: (e) => String(e.name ?? '') },
]

const show = (v: unknown): string => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? ''))

function summarize(e: Rec): string {
  return Object.entries(e)
    .filter(([k, v]) => k !== 'id' && v !== '' && v !== false)
    .map(([k, v]) => `${FIELD_LABELS[k] ?? k}: ${show(v)}`)
    .join('\n')
}

/** Structural comparison of two resume snapshots (entries matched by id). */
export function compareContent(
  a: ResumeContent, b: ResumeContent,
  sa?: ResumeSettings, sb?: ResumeSettings,
): Change[] {
  const changes: Change[] = []

  for (const k of Object.keys(a.personal) as (keyof ResumeContent['personal'])[]) {
    if (a.personal[k] !== b.personal[k]) {
      changes.push({
        section: 'Personal information', label: FIELD_LABELS[k] ?? k,
        kind: !a.personal[k] ? 'added' : !b.personal[k] ? 'removed' : 'modified',
        before: a.personal[k], after: b.personal[k],
      })
    }
  }
  if (a.summary !== b.summary) {
    changes.push({
      section: 'Professional summary', label: 'Summary',
      kind: !a.summary ? 'added' : !b.summary ? 'removed' : 'modified', before: a.summary, after: b.summary,
    })
  }

  for (const sec of ARRAY_SECTIONS) {
    const la = a[sec.key] as unknown as Rec[]
    const lb = b[sec.key] as unknown as Rec[]
    const ma = new Map(la.map((e) => [String(e.id), e]))
    const mb = new Map(lb.map((e) => [String(e.id), e]))
    for (const [id, e] of ma) {
      if (!mb.has(id)) {
        changes.push({ section: sec.label, label: sec.nameOf(e) || 'Entry', kind: 'removed', before: summarize(e), after: '' })
      }
    }
    for (const [id, e] of mb) {
      const old = ma.get(id)
      if (!old) {
        changes.push({ section: sec.label, label: sec.nameOf(e) || 'Entry', kind: 'added', before: '', after: summarize(e) })
        continue
      }
      for (const f of Object.keys(e)) {
        if (f === 'id') continue
        if (stableStringify(old[f]) !== stableStringify(e[f])) {
          changes.push({
            section: sec.label, label: `${sec.nameOf(e) || 'Entry'} › ${FIELD_LABELS[f] ?? f}`,
            kind: old[f] === '' || old[f] === undefined ? 'added' : e[f] === '' ? 'removed' : 'modified',
            before: show(old[f]), after: show(e[f]),
          })
        }
      }
    }
    const shared = [...mb.keys()].filter((id) => ma.has(id))
    const orderA = [...ma.keys()].filter((id) => mb.has(id))
    if (stableStringify(shared) !== stableStringify(orderA)) {
      changes.push({ section: sec.label, label: 'Order', kind: 'modified', before: 'Previous order', after: 'New order' })
    }
  }

  if (sa && sb && stableStringify(sa) !== stableStringify(sb)) {
    if (sa.templateSlug !== sb.templateSlug)
      changes.push({ section: 'Design', label: 'Template', kind: 'modified', before: sa.templateSlug, after: sb.templateSlug })
    if (sa.fontScale !== sb.fontScale)
      changes.push({ section: 'Design', label: 'Font scale', kind: 'modified', before: String(sa.fontScale), after: String(sb.fontScale) })
    if (sa.accentColor !== sb.accentColor)
      changes.push({ section: 'Design', label: 'Accent colour', kind: 'modified', before: sa.accentColor, after: sb.accentColor })
  }
  return changes
}

export function compareVersions(older: ResumeVersion, newer: ResumeVersion): Change[] {
  return compareContent(
    normalizeContent(older.content), normalizeContent(newer.content), older.settings, newer.settings,
  )
}

/**
 * Pure model of what a restore does: the restored snapshot becomes the new
 * current content, and history is untouched (a new snapshot is appended).
 */
export function planRestore(
  history: ResumeVersion[], target: ResumeVersion,
): { content: ResumeContent; settings: ResumeSettings; description: string; nextVersionNumber: number } {
  const next = history.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1
  return {
    content: normalizeContent(JSON.parse(JSON.stringify(target.content))),
    settings: { ...target.settings },
    description: `Restored from version ${target.versionNumber}`,
    nextVersionNumber: next,
  }
}
