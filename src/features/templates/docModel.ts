import type { ResumeContent } from '@/types/resume'
import {
  formatMonth, formatRange, groupSkills, hasText, pruneContent, toBullets,
} from '@/lib/utilities/resume'
import type { SectionKey, TemplateDefinition } from '@/features/templates/catalog'

export interface ContactItem { text: string; href?: string }

/** Flat, template-agnostic block list. Both the HTML preview and the PDF consume it. */
export type DocBlock =
  | { type: 'header'; name: string; title: string; contacts: ContactItem[] }
  | { type: 'heading'; text: string }
  | { type: 'entryHead'; primary: string; secondary: string; dates: string; extra: string; links: ContactItem[] }
  | { type: 'bullet'; text: string }
  | { type: 'para'; text: string }
  | { type: 'skillGroup'; label: string; items: string }
  | { type: 'line'; text: string; dates: string; link?: ContactItem }

export type DocLanguage = 'en' | 'id'

const HEADINGS: Record<DocLanguage, Record<SectionKey, string>> = {
  en: {
    summary: 'Professional Summary', experience: 'Work Experience', education: 'Education',
    skills: 'Skills', projects: 'Projects', certifications: 'Certifications', languages: 'Languages',
    awards: 'Awards', publications: 'Publications', volunteer: 'Volunteer Experience', organizations: 'Organizations',
  },
  id: {
    summary: 'Ringkasan Profesional', experience: 'Pengalaman Kerja', education: 'Pendidikan',
    skills: 'Keahlian', projects: 'Proyek', certifications: 'Sertifikasi', languages: 'Bahasa',
    awards: 'Penghargaan', publications: 'Publikasi', volunteer: 'Pengalaman Sukarelawan', organizations: 'Organisasi',
  },
}

export const sectionHeading = (key: SectionKey, lang: DocLanguage = 'en'): string => HEADINGS[lang][key]

const join = (parts: string[], sep = ' | ') => parts.filter(hasText).join(sep)

export function buildBlocks(
  raw: ResumeContent,
  template: TemplateDefinition,
  lang: DocLanguage = 'en',
): DocBlock[] {
  const c = pruneContent(raw)
  const blocks: DocBlock[] = []
  const p = c.personal

  const contacts: ContactItem[] = []
  if (hasText(p.email)) contacts.push({ text: p.email.trim(), href: `mailto:${p.email.trim()}` })
  if (hasText(p.phone)) contacts.push({ text: p.phone.trim() })
  if (hasText(p.location)) contacts.push({ text: p.location.trim() })
  for (const url of [p.linkedin, p.github, p.portfolio, p.website]) {
    if (hasText(url)) contacts.push({ text: url.trim().replace(/^https?:\/\//, '').replace(/\/$/, ''), href: url.trim() })
  }
  blocks.push({ type: 'header', name: p.fullName.trim(), title: p.title.trim(), contacts })

  const push = (key: SectionKey, body: DocBlock[]) => {
    if (body.length === 0) return
    blocks.push({ type: 'heading', text: sectionHeading(key, lang) }, ...body)
  }

  const builders: Record<SectionKey, () => DocBlock[]> = {
    summary: () => (hasText(c.summary) ? c.summary.split(/\n{2,}/).map((t) => ({ type: 'para' as const, text: t.trim() })).filter((b) => b.text) : []),
    experience: () =>
      c.experience.flatMap<DocBlock>((e) => [
        {
          type: 'entryHead', primary: e.title.trim(), secondary: join([e.company, e.location], ', '),
          dates: formatRange(e.startDate, e.endDate, e.current), extra: e.employmentType && e.employmentType !== 'Full-time' ? e.employmentType : '', links: [],
        },
        ...[...toBullets(e.responsibilities), ...toBullets(e.achievements)].map((t) => ({ type: 'bullet' as const, text: t })),
      ]),
    education: () =>
      c.education.flatMap<DocBlock>((e) => [
        {
          type: 'entryHead', primary: join([e.degree, e.field], ', '), secondary: e.institution.trim(),
          dates: formatRange(e.startDate, e.endDate), extra: hasText(e.gpa) ? `GPA: ${e.gpa.trim()}` : '', links: [],
        },
        ...toBullets(e.description).map((t) => ({ type: 'bullet' as const, text: t })),
      ]),
    skills: () => {
      const groups = groupSkills(c.skills)
      if (template.style.skillsLayout === 'inline') {
        return [{ type: 'skillGroup' as const, label: '', items: groups.flatMap((g) => g.skills.map((s) => s.name.trim())).join(', ') }]
      }
      return groups.map((g) => ({
        type: 'skillGroup' as const, label: g.category, items: g.skills.map((s) => s.name.trim()).join(', '),
      }))
    },
    projects: () =>
      c.projects.flatMap<DocBlock>((pr) => {
        const links: ContactItem[] = []
        if (hasText(pr.githubUrl)) links.push({ text: 'GitHub', href: pr.githubUrl.trim() })
        if (hasText(pr.demoUrl)) links.push({ text: 'Live demo', href: pr.demoUrl.trim() })
        return [
          {
            type: 'entryHead', primary: pr.name.trim(), secondary: join([pr.role, pr.technologies], ' — '),
            dates: formatRange(pr.startDate, pr.endDate), extra: '', links,
          },
          ...toBullets(pr.description).map((t) => ({ type: 'bullet' as const, text: t })),
        ]
      }),
    certifications: () =>
      c.certifications.map<DocBlock>((x) => ({
        type: 'line',
        text: join([x.name, x.issuer, hasText(x.credentialId) ? `ID: ${x.credentialId}` : ''], ' — '),
        dates: formatRange(x.issueDate, x.expirationDate),
        link: hasText(x.credentialUrl) ? { text: 'Credential', href: x.credentialUrl.trim() } : undefined,
      })),
    languages: () => [
      { type: 'line' as const, text: c.languages.map((l) => (hasText(l.level) ? `${l.name.trim()} (${l.level.trim()})` : l.name.trim())).join(', '), dates: '' },
    ].filter(() => c.languages.length > 0),
    awards: () =>
      c.awards.flatMap<DocBlock>((a) => [
        { type: 'line', text: join([a.title, a.issuer], ' — '), dates: formatMonth(a.date) },
        ...toBullets(a.description).map((t) => ({ type: 'bullet' as const, text: t })),
      ]),
    publications: () =>
      c.publications.flatMap<DocBlock>((a) => [
        {
          type: 'line', text: join([a.title, a.publisher], ' — '), dates: formatMonth(a.date),
          link: hasText(a.url) ? { text: 'Link', href: a.url.trim() } : undefined,
        },
        ...toBullets(a.description).map((t) => ({ type: 'bullet' as const, text: t })),
      ]),
    volunteer: () =>
      c.volunteer.flatMap<DocBlock>((v) => [
        { type: 'entryHead', primary: v.role.trim(), secondary: v.organization.trim(), dates: formatRange(v.startDate, v.endDate), extra: '', links: [] },
        ...toBullets(v.description).map((t) => ({ type: 'bullet' as const, text: t })),
      ]),
    organizations: () =>
      c.organizations.flatMap<DocBlock>((o) => [
        { type: 'entryHead', primary: o.name.trim(), secondary: o.role.trim(), dates: formatRange(o.startDate, o.endDate), extra: '', links: [] },
        ...toBullets(o.description).map((t) => ({ type: 'bullet' as const, text: t })),
      ]),
  }

  for (const key of template.style.sectionOrder) push(key, builders[key]())
  return blocks
}

/** Plain-text rendering of the document; used for diffing, tests and ATS text extraction checks. */
export function blocksToText(blocks: DocBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'header': return [b.name, b.title, b.contacts.map((x) => x.text).join(' | ')].filter(Boolean).join('\n')
        case 'heading': return `\n${b.text.toUpperCase()}`
        case 'entryHead': return [b.primary, b.secondary, b.dates, b.extra].filter(Boolean).join(' | ')
        case 'bullet': return `- ${b.text}`
        case 'para': return b.text
        case 'skillGroup': return b.label ? `${b.label}: ${b.items}` : b.items
        case 'line': return [b.text, b.dates].filter(Boolean).join(' | ')
      }
    })
    .join('\n')
}
