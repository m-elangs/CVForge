import type {
  Education,
  Experience,
  Project,
  ResumeContent,
  ResumeSettings,
  SectionMap,
  ProfileSection,
  Skill,
} from '@/types/resume'

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export const DEFAULT_SETTINGS: ResumeSettings = {
  templateSlug: 'classic-professional',
  fontScale: 1,
  accentColor: '#1d4ed8',
}

export function emptyContent(): ResumeContent {
  return {
    personal: {
      fullName: '',
      title: '',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      portfolio: '',
      website: '',
    },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
    awards: [],
    publications: [],
    volunteer: [],
    organizations: [],
  }
}

type Factories = { [K in ProfileSection]: () => SectionMap[K] }

export const sectionFactories: Factories = {
  experience: () => ({
    id: newId(), title: '', company: '', location: '', employmentType: 'Full-time',
    startDate: '', endDate: '', current: false, responsibilities: '', achievements: '',
  }),
  education: () => ({
    id: newId(), institution: '', degree: '', field: '', startDate: '', endDate: '', gpa: '', description: '',
  }),
  project: () => ({
    id: newId(), name: '', description: '', role: '', technologies: '', githubUrl: '', demoUrl: '',
    startDate: '', endDate: '',
  }),
  skill: () => ({ id: newId(), name: '', category: 'General', level: '' }),
  language: () => ({ id: newId(), name: '', level: 'Professional' }),
  certification: () => ({
    id: newId(), name: '', issuer: '', issueDate: '', expirationDate: '', credentialId: '', credentialUrl: '',
  }),
  award: () => ({ id: newId(), title: '', issuer: '', date: '', description: '' }),
  publication: () => ({ id: newId(), title: '', publisher: '', date: '', url: '', description: '' }),
  volunteer: () => ({ id: newId(), role: '', organization: '', startDate: '', endDate: '', description: '' }),
  organization: () => ({ id: newId(), name: '', role: '', startDate: '', endDate: '', description: '' }),
  course: () => ({ id: newId(), name: '', provider: '', date: '' }),
  achievement: () => ({ id: newId(), title: '', description: '' }),
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Fill missing keys of a stored record from a factory (forward-compat for older snapshots). */
function mergeEntry<T extends object>(base: T, raw: unknown): T {
  if (!isRecord(raw)) return base
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const key of Object.keys(base)) {
    const incoming = raw[key]
    if (incoming !== undefined && typeof incoming === typeof (base as Record<string, unknown>)[key]) {
      out[key] = incoming
    }
  }
  return out as T
}

function mergeList<T extends { id: string }>(factory: () => T, raw: unknown): T[] {
  if (!Array.isArray(raw)) return []
  return raw.map((r) => {
    const merged = mergeEntry(factory(), r)
    if (isRecord(r) && typeof r.id === 'string' && r.id) merged.id = r.id
    return merged
  })
}

/** Defensive normalisation of untrusted JSONB into a complete ResumeContent. */
export function normalizeContent(raw: unknown): ResumeContent {
  const base = emptyContent()
  if (!isRecord(raw)) return base
  return {
    personal: mergeEntry(base.personal, raw.personal),
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    experience: mergeList(sectionFactories.experience, raw.experience),
    education: mergeList(sectionFactories.education, raw.education),
    skills: mergeList(sectionFactories.skill, raw.skills),
    projects: mergeList(sectionFactories.project, raw.projects),
    certifications: mergeList(sectionFactories.certification, raw.certifications),
    languages: mergeList(sectionFactories.language, raw.languages),
    awards: mergeList(sectionFactories.award, raw.awards),
    publications: mergeList(sectionFactories.publication, raw.publications),
    volunteer: mergeList(sectionFactories.volunteer, raw.volunteer),
    organizations: mergeList(sectionFactories.organization, raw.organizations),
  }
}

export function normalizeSettings(raw: unknown): ResumeSettings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS }
  const fontScale =
    typeof raw.fontScale === 'number' && raw.fontScale >= 0.85 && raw.fontScale <= 1.15
      ? raw.fontScale
      : DEFAULT_SETTINGS.fontScale
  const accent =
    typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor)
      ? raw.accentColor
      : DEFAULT_SETTINGS.accentColor
  return {
    templateSlug: typeof raw.templateSlug === 'string' && raw.templateSlug ? raw.templateSlug : DEFAULT_SETTINGS.templateSlug,
    fontScale,
    accentColor: accent,
  }
}

// ---------------------------------------------------------------------------
// Text helpers shared by renderers, ATS engine and diffing
// ---------------------------------------------------------------------------

/** Split a multi-line text block into clean bullet strings (strips leading "-", "•", "*"). */
export function toBullets(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*–]\s*/, '').trim())
    .filter(Boolean)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2023-04" → "Apr 2023". Unknown formats are returned untouched. */
export function formatMonth(value: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(value)
  if (!m) return value
  const idx = Number(m[2]) - 1
  return `${MONTHS[idx] ?? m[2]} ${m[1]}`
}

export function formatRange(start: string, end: string, current = false): string {
  const s = formatMonth(start)
  const e = current ? 'Present' : formatMonth(end)
  if (s && e) return `${s} – ${e}`
  return s || e
}

/** Group skills by category preserving first-seen order. */
export function groupSkills(skills: Skill[]): { category: string; skills: Skill[] }[] {
  const groups = new Map<string, Skill[]>()
  for (const s of skills) {
    if (!s.name.trim()) continue
    const key = s.category.trim() || 'General'
    const list = groups.get(key) ?? []
    list.push(s)
    groups.set(key, list)
  }
  return [...groups.entries()].map(([category, list]) => ({ category, skills: list }))
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const copy = [...list]
  const [item] = copy.splice(from, 1)
  copy.splice(to, 0, item as T)
  return copy
}

export const hasText = (v: string | undefined | null): boolean => !!v && v.trim().length > 0

export const isExperienceFilled = (e: Experience): boolean => hasText(e.title) || hasText(e.company)
export const isEducationFilled = (e: Education): boolean => hasText(e.institution) || hasText(e.degree)
export const isProjectFilled = (p: Project): boolean => hasText(p.name)

/** Drop entries the user added but never filled in, for rendering/export. */
export function pruneContent(c: ResumeContent): ResumeContent {
  return {
    ...c,
    experience: c.experience.filter(isExperienceFilled),
    education: c.education.filter(isEducationFilled),
    skills: c.skills.filter((s) => hasText(s.name)),
    projects: c.projects.filter(isProjectFilled),
    certifications: c.certifications.filter((x) => hasText(x.name)),
    languages: c.languages.filter((x) => hasText(x.name)),
    awards: c.awards.filter((x) => hasText(x.title)),
    publications: c.publications.filter((x) => hasText(x.title)),
    volunteer: c.volunteer.filter((x) => hasText(x.role) || hasText(x.organization)),
    organizations: c.organizations.filter((x) => hasText(x.name)),
  }
}

/** Deep clone JSON-safe data so resumes never share references. */
export function cloneContent(c: ResumeContent): ResumeContent {
  return JSON.parse(JSON.stringify(c)) as ResumeContent
}

/** Stable (key-sorted) JSON for change detection. */
export function stableStringify(value: unknown): string {
  const seen = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(seen)
    if (isRecord(v)) {
      return Object.keys(v)
        .sort()
        .reduce<Record<string, unknown>>((acc, k) => {
          acc[k] = seen(v[k])
          return acc
        }, {})
    }
    return v
  }
  return JSON.stringify(seen(value))
}
