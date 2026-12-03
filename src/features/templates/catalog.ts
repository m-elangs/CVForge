import type { TemplateTraits } from '@/features/ats/engine'

export type SectionKey =
  | 'summary' | 'experience' | 'education' | 'skills' | 'projects'
  | 'certifications' | 'languages' | 'awards' | 'publications' | 'volunteer' | 'organizations'

export type HeadingStyle = 'rule' | 'plain' | 'bar' | 'caps'

export interface TemplateStyle {
  fontFamily: 'serif' | 'sans'
  /** Body font size in pt (at fontScale = 1). */
  baseSize: number
  nameSize: number
  headerAlign: 'center' | 'left'
  headingStyle: HeadingStyle
  /** Accent colour is applied to section headings only (keeps ATS parsing safe). */
  accentHeadings: boolean
  /** Vertical gap between sections in pt. */
  sectionGap: number
  lineHeight: number
  sectionOrder: SectionKey[]
  skillsLayout: 'grouped' | 'inline'
}

export interface TemplateDefinition {
  slug: string
  name: string
  description: string
  category: string
  ats: 'excellent' | 'good'
  atsNote: string
  style: TemplateStyle
}

const BASE_ORDER: SectionKey[] = [
  'summary', 'experience', 'education', 'skills', 'projects',
  'certifications', 'languages', 'awards', 'publications', 'volunteer', 'organizations',
]

export const TEMPLATES: TemplateDefinition[] = [
  {
    slug: 'classic-professional',
    name: 'Classic Professional',
    description: 'Traditional serif layout with a centered header and ruled section headings. Safe for any industry.',
    category: 'professional',
    ats: 'excellent',
    atsNote: 'Single column, serif body text, no graphics.',
    style: {
      fontFamily: 'serif', baseSize: 11, nameSize: 22, headerAlign: 'center', headingStyle: 'rule',
      accentHeadings: false, sectionGap: 12, lineHeight: 1.3, sectionOrder: BASE_ORDER, skillsLayout: 'grouped',
    },
  },
  {
    slug: 'modern-minimalist',
    name: 'Modern Minimalist',
    description: 'Clean sans-serif design with a left-aligned header and generous whitespace.',
    category: 'modern',
    ats: 'excellent',
    atsNote: 'Single column, sans-serif, plain headings.',
    style: {
      fontFamily: 'sans', baseSize: 10.5, nameSize: 24, headerAlign: 'left', headingStyle: 'plain',
      accentHeadings: false, sectionGap: 14, lineHeight: 1.35, sectionOrder: BASE_ORDER, skillsLayout: 'grouped',
    },
  },
  {
    slug: 'executive-resume',
    name: 'Executive Resume',
    description: 'Authoritative layout with uppercase headings that emphasises leadership summary and achievements.',
    category: 'executive',
    ats: 'excellent',
    atsNote: 'Single column, uppercase headings, no graphics.',
    style: {
      fontFamily: 'serif', baseSize: 11, nameSize: 26, headerAlign: 'left', headingStyle: 'caps',
      accentHeadings: false, sectionGap: 14, lineHeight: 1.35,
      sectionOrder: ['summary', 'experience', 'education', 'skills', 'certifications', 'awards', 'publications', 'organizations', 'volunteer', 'languages', 'projects'],
      skillsLayout: 'inline',
    },
  },
  {
    slug: 'technical-resume',
    name: 'Technical Resume',
    description: 'Skills-forward layout with grouped technology lists for engineers, analysts and developers.',
    category: 'technical',
    ats: 'excellent',
    atsNote: 'Single column, keyword-friendly skills block placed early.',
    style: {
      fontFamily: 'sans', baseSize: 10, nameSize: 22, headerAlign: 'left', headingStyle: 'rule',
      accentHeadings: false, sectionGap: 10, lineHeight: 1.3,
      sectionOrder: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'awards', 'publications', 'languages', 'volunteer', 'organizations'],
      skillsLayout: 'grouped',
    },
  },
  {
    slug: 'graduate',
    name: 'Graduate / Fresh Graduate',
    description: 'Education-first layout that highlights projects, coursework and activities.',
    category: 'entry-level',
    ats: 'excellent',
    atsNote: 'Single column, education and projects first.',
    style: {
      fontFamily: 'sans', baseSize: 10.5, nameSize: 22, headerAlign: 'center', headingStyle: 'rule',
      accentHeadings: false, sectionGap: 12, lineHeight: 1.35,
      sectionOrder: ['summary', 'education', 'projects', 'experience', 'skills', 'certifications', 'organizations', 'volunteer', 'awards', 'languages', 'publications'],
      skillsLayout: 'inline',
    },
  },
  {
    slug: 'simple-corporate',
    name: 'Simple Corporate',
    description: 'Understated corporate style with an accent colour limited to section headings.',
    category: 'corporate',
    ats: 'good',
    atsNote: 'Single column; accent colour on headings only (still plain text).',
    style: {
      fontFamily: 'sans', baseSize: 10.5, nameSize: 22, headerAlign: 'left', headingStyle: 'bar',
      accentHeadings: true, sectionGap: 12, lineHeight: 1.35, sectionOrder: BASE_ORDER, skillsLayout: 'grouped',
    },
  },
]

export const DEFAULT_TEMPLATE_SLUG = TEMPLATES[0]!.slug

export function getTemplate(slug: string | undefined | null): TemplateDefinition {
  return TEMPLATES.find((t) => t.slug === slug) ?? TEMPLATES[0]!
}

export function templateTraits(t: TemplateDefinition): TemplateTraits {
  return {
    columns: 1,
    usesTables: false,
    hasDecorativeElements: false,
    fontFamily: t.style.fontFamily,
    baseFontSizePt: t.style.baseSize,
    accentOnHeadingsOnly: t.style.accentHeadings,
  }
}
