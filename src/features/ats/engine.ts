import type { ResumeContent } from '@/types/resume'
import { toBullets, pruneContent } from '@/lib/utilities/resume'
import { analyzeKeywords, type KeywordAnalysis } from './keywords'

export type CheckStatus = 'pass' | 'warning' | 'critical' | 'info'
export type CategoryId = 'contact' | 'structure' | 'formatting' | 'content' | 'keywords' | 'fileReadiness'

export interface Check {
  id: string
  category: CategoryId
  status: CheckStatus
  title: string
  detail: string
  /** Actionable fix, present on warnings/criticals. */
  recommendation?: string
  /** Relative importance inside its category. */
  weight: number
}

export interface CategoryScore {
  id: CategoryId
  label: string
  /** Weight in the overall score (percent, before normalisation). */
  weight: number
  /** 0–100, or null if not applicable (e.g. keywords without a job description). */
  score: number | null
}

export interface TemplateTraits {
  columns: 1 | 2
  usesTables: boolean
  hasDecorativeElements: boolean
  fontFamily: 'serif' | 'sans'
  baseFontSizePt: number
  accentOnHeadingsOnly: boolean
}

export interface AtsOptions {
  targetTitle?: string
  jobDescription?: string
  traits: TemplateTraits
  fontScale?: number
  /** Whether a PDF export has been generated successfully in this session (informational). */
  exportVerified?: boolean
}

export interface AtsResult {
  overall: number
  label: ScoreLabel
  categories: CategoryScore[]
  checks: Check[]
  keywords: KeywordAnalysis | null
  recommendations: string[]
  disclaimer: string
}

export type ScoreLabel = 'Excellent' | 'Good' | 'Needs Improvement' | 'Requires Attention'

export const CATEGORY_WEIGHTS: Record<Exclude<CategoryId, 'fileReadiness'>, number> = {
  contact: 15,
  structure: 25,
  formatting: 20,
  content: 20,
  keywords: 20,
}

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  contact: 'Contact information',
  structure: 'Resume structure',
  formatting: 'Formatting',
  content: 'Content quality',
  keywords: 'Job keyword relevance',
  fileReadiness: 'File readiness',
}

export const ATS_DISCLAIMER =
  'This score is an internal heuristic assessment produced by CVForge. It is not an official ATS certification and cannot predict how any employer’s screening system will treat your resume.'

export function scoreLabel(score: number): ScoreLabel {
  if (score >= 90) return 'Excellent'
  if (score >= 75) return 'Good'
  if (score >= 60) return 'Needs Improvement'
  return 'Requires Attention'
}

const WEAK_PHRASES = [
  'responsible for', 'worked on', 'helped', 'assisted with', 'duties included',
  'tasked with', 'in charge of', 'involved in', 'participated in', 'handled',
]

const STANDARD_HEADINGS = [
  'Summary', 'Experience', 'Education', 'Skills', 'Projects', 'Certifications',
  'Languages', 'Awards', 'Publications', 'Volunteer Experience', 'Organizations',
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function mk(
  category: CategoryId, id: string, weight: number, pass: boolean | 'warn',
  title: string, passDetail: string, failDetail: string, recommendation: string,
  failStatus: 'warning' | 'critical' = 'warning',
): Check {
  if (pass === true) return { id, category, weight, status: 'pass', title, detail: passDetail }
  return {
    id, category, weight, title, detail: failDetail, recommendation,
    status: pass === 'warn' ? 'warning' : failStatus,
  }
}

function contactChecks(c: ResumeContent): Check[] {
  const p = c.personal
  return [
    mk('contact', 'contact-name', 3, p.fullName.trim().length >= 2, 'Full name',
      'Your name is present.', 'No name is provided.', 'Add your full name so the parser can identify you.', 'critical'),
    mk('contact', 'contact-email', 3,
      p.email.trim() === '' ? false : EMAIL_RE.test(p.email.trim()), 'Email address',
      'A valid email address is present.', 'No valid email address was found.',
      'Add a professional email address — recruiters and ATS use it as a unique identifier.', 'critical'),
    mk('contact', 'contact-phone', 2, p.phone.trim().length >= 6, 'Phone number',
      'A phone number is present.', 'No phone number was found.', 'Add a phone number in plain text.'),
    mk('contact', 'contact-location', 1, p.location.trim().length > 0, 'Location',
      'Location is present.', 'No location provided.', 'Add your city and country (a full street address is not necessary).'),
    mk('contact', 'contact-links', 1,
      [p.linkedin, p.github, p.portfolio, p.website].some((v) => v.trim().length > 0),
      'Professional links', 'At least one professional link is present.', 'No professional links provided.',
      'Add a LinkedIn, GitHub or portfolio URL if you have one.'),
  ]
}

function structureChecks(c: ResumeContent): Check[] {
  const technical = c.skills.length > 0 || c.projects.length > 0
  return [
    mk('structure', 'structure-summary', 4, c.summary.trim().length > 0, 'Professional summary',
      'A summary section exists.', 'No professional summary found.',
      'Add a 2–4 sentence summary of your role, strengths and goals.'),
    mk('structure', 'structure-experience', 8, c.experience.length > 0, 'Work experience',
      'Work experience is listed.', 'No work experience entries found.',
      'Add work experience, internships or freelance work. If you are a graduate, list internships and projects.',
      'critical'),
    mk('structure', 'structure-education', 5, c.education.length > 0, 'Education',
      'Education is listed.', 'No education entries found.', 'Add your highest education, or relevant training.', 'warning'),
    mk('structure', 'structure-skills', 5, c.skills.length >= 3 ? true : c.skills.length > 0 ? 'warn' : false,
      'Skills section',
      'A skills section with several skills exists.',
      c.skills.length === 0 ? 'No skills were found.' : 'Only a few skills are listed.',
      'List at least 5–10 skills you genuinely have, grouped by category.', c.skills.length === 0 ? 'critical' : 'warning'),
    mk('structure', 'structure-projects', 3, c.projects.length > 0 || !technical || c.experience.length >= 2,
      'Projects (where relevant)', 'Projects are listed or not required for your profile.',
      'No projects listed.', 'Add one or two relevant projects, especially if you are early in your career.'),
  ]
}

function formattingChecks(c: ResumeContent, o: AtsOptions): Check[] {
  const t = o.traits
  const scale = o.fontScale ?? 1
  const effectivePt = t.baseFontSizePt * scale
  const contactText = [c.personal.email, c.personal.phone, c.personal.location].join(' ')
  // Characters that often come from icon fonts or emoji, which ATS parsers drop.
  const iconLike = /[\u2600-\u27BF\uE000-\uF8FF\u{1F300}-\u{1FAFF}]/u.test(contactText + c.summary)
  return [
    mk('formatting', 'fmt-headings', 4, true, 'Standard section headings',
      `Sections use standard headings (${STANDARD_HEADINGS.slice(0, 5).join(', ')}…).`, '', ''),
    mk('formatting', 'fmt-contact-text', 4, !iconLike, 'Text-based contact information',
      'Contact details are rendered as plain text.', 'Icons or symbols were found in contact/summary text.',
      'Remove emoji or icon characters from contact details; write them as plain text.'),
    mk('formatting', 'fmt-columns', 4, t.columns === 1, 'Single-column layout',
      'The selected template is single-column.', 'The selected template uses multiple columns.',
      'Choose a single-column template for best parsing.'),
    mk('formatting', 'fmt-tables', 3, !t.usesTables, 'Tables and complex layouts',
      'No tables or complex layout structures are used.', 'The template uses tables.', 'Choose a template without tables.'),
    mk('formatting', 'fmt-font', 3, effectivePt >= 10 && effectivePt <= 12 ? true : effectivePt >= 9.5 ? 'warn' : false,
      'Font readability', `Body text is about ${effectivePt.toFixed(1)}pt — readable.`,
      `Body text is about ${effectivePt.toFixed(1)}pt.`, 'Keep body text between 10 and 12pt.'),
    mk('formatting', 'fmt-decor', 2, !t.hasDecorativeElements, 'Decorative elements',
      t.accentOnHeadingsOnly ? 'Colour is used only on headings; no graphics or icons.' : 'No graphics, icons or charts are used.',
      'The template includes decorative elements.', 'Prefer templates without graphics or icons.'),
  ]
}

function allBullets(c: ResumeContent): string[] {
  return [
    ...c.experience.flatMap((e) => [...toBullets(e.responsibilities), ...toBullets(e.achievements)]),
    ...c.projects.flatMap((p) => toBullets(p.description)),
  ]
}

function dateStyles(text: string): Set<string> {
  const styles = new Set<string>()
  if (/\b\d{1,2}\/\d{4}\b/.test(text)) styles.add('mm/yyyy')
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(text)) styles.add('dd/mm/yyyy')
  if (/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/i.test(text)) styles.add('Mon yyyy')
  if (/\b\d{4}-\d{2}(?:-\d{2})?\b/.test(text)) styles.add('iso')
  return styles
}

function contentChecks(c: ResumeContent): Check[] {
  const bullets = allBullets(c)
  const summaryLen = c.summary.trim().length
  const weak = bullets.filter((b) => WEAK_PHRASES.some((w) => b.toLowerCase().startsWith(w)))
  const long = bullets.filter((b) => b.length > 220)
  const emptyDesc = c.experience.filter((e) => !e.responsibilities.trim() && !e.achievements.trim())
  const quantified = bullets.filter((b) => /\d|%/.test(b)).length
  const noAchievements = c.experience.filter((e) => toBullets(e.achievements).length === 0)
  const firstWords = new Map<string, number>()
  for (const b of bullets) {
    const w = b.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '')
    if (w && w.length > 2) firstWords.set(w, (firstWords.get(w) ?? 0) + 1)
  }
  const repeated = [...firstWords.entries()].filter(([, n]) => n >= 3).map(([w]) => w)
  const allText = [c.summary, ...bullets].join(' \n ')
  const styles = dateStyles(allText)
  const datedWithout = c.experience.filter((e) => !e.startDate).length
  const datesInconsistent =
    styles.size > 1 || (c.experience.length > 1 && datedWithout > 0 && datedWithout < c.experience.length)

  const checks = [
    mk('content', 'content-summary-length',
      3, summaryLen >= 200 && summaryLen <= 800 ? true : summaryLen >= 60 ? 'warn' : false,
      'Summary length', `Summary length (${summaryLen} characters) is healthy.`,
      summaryLen === 0 ? 'The summary is empty.' : summaryLen < 200 ? `The summary is short (${summaryLen} characters).` : `The summary is long (${summaryLen} characters).`,
      'Aim for 200–800 characters: your role, years of experience, strengths and a goal.',
      summaryLen === 0 ? 'warning' : 'warning'),
    mk('content', 'content-empty-desc', 4, emptyDesc.length === 0, 'Role descriptions',
      'Every role has a description.', `${emptyDesc.length} role(s) have no description.`,
      `Add responsibilities or achievements for: ${emptyDesc.map((e) => e.title || e.company || 'untitled role').join(', ')}.`,
      'critical'),
    mk('content', 'content-achievements', 4,
      c.experience.length === 0 ? true : noAchievements.length === 0 && quantified > 0 ? true : quantified > 0 ? 'warn' : false,
      'Measurable achievements', 'Achievements and quantified results are present.',
      quantified === 0 ? 'No quantified results (numbers, percentages) were found.' : `${noAchievements.length} role(s) lack an achievements section.`,
      'Add outcomes with numbers you can verify, e.g. “Reduced load time by 30%”.'),
    mk('content', 'content-weak-verbs', 3, weak.length === 0, 'Action verbs',
      'Bullets begin with strong wording.', `${weak.length} bullet(s) start with weak phrases (e.g. “responsible for”).`,
      'Start bullets with verbs such as Built, Led, Designed, Improved, Reduced, Delivered.'),
    mk('content', 'content-repeated', 2, repeated.length === 0, 'Repeated opening words',
      'Bullet openings are varied.', `Several bullets start with the same word: ${repeated.join(', ')}.`,
      'Vary how your bullets begin to keep the reader engaged.'),
    mk('content', 'content-dates', 2, !datesInconsistent, 'Date format consistency',
      'Dates are consistently formatted.',
      styles.size > 1 ? `Multiple date formats found in text (${[...styles].join(', ')}).` : 'Some roles have dates while others do not.',
      'Use one date format and give every role a start (and end) date.'),
    mk('content', 'content-bullet-length', 2, long.length === 0, 'Bullet length',
      'Bullets are concise.', `${long.length} bullet(s) exceed 220 characters.`, 'Split long bullets into shorter, focused statements.'),
  ]
  // Checks that cannot be evaluated without bullet content must not inflate the score.
  const vacuous = new Set<string>()
  if (c.experience.length === 0) { vacuous.add('content-empty-desc'); vacuous.add('content-achievements') }
  if (bullets.length === 0) { vacuous.add('content-weak-verbs'); vacuous.add('content-repeated'); vacuous.add('content-bullet-length') }
  if (allText.trim().length === 0) vacuous.add('content-dates')
  return checks.map((ch) => (vacuous.has(ch.id) ? { ...ch, weight: 0, status: ch.status === 'pass' ? ('info' as const) : ch.status } : ch))
}

function fileChecks(c: ResumeContent, o: AtsOptions): Check[] {
  const text = [c.summary, ...allBullets(c)].join(' ').length
  return [
    { id: 'file-text', category: 'fileReadiness', weight: 0, status: 'pass',
      title: 'Text-based PDF output', detail: 'CVForge exports selectable text (not images), which ATS can parse.' },
    { id: 'file-structure', category: 'fileReadiness', weight: 0, status: 'pass',
      title: 'Consistent document structure', detail: 'Headings and sections follow the same order in the preview and the PDF.' },
    text >= 300
      ? { id: 'file-readable', category: 'fileReadiness', weight: 0, status: 'pass', title: 'Readable content', detail: 'There is enough text content for the document to be parsed meaningfully.' }
      : { id: 'file-readable', category: 'fileReadiness', weight: 0, status: 'warning', title: 'Readable content', detail: 'Very little body text was found.', recommendation: 'Add more detail to your summary and experience.' },
    o.exportVerified
      ? { id: 'file-export', category: 'fileReadiness', weight: 0, status: 'pass', title: 'Export success', detail: 'A PDF export completed successfully in this session.' }
      : { id: 'file-export', category: 'fileReadiness', weight: 0, status: 'info', title: 'Export success', detail: 'No PDF has been exported in this session yet — export one and open it to confirm that text is selectable.' },
  ]
}

function categoryScore(checks: Check[]): number {
  const total = checks.reduce((s, c) => s + c.weight, 0)
  if (total === 0) return 100
  const earned = checks.reduce(
    (s, c) => s + c.weight * (c.status === 'pass' || c.status === 'info' ? 1 : c.status === 'warning' ? 0.5 : 0), 0)
  return Math.round((earned / total) * 100)
}

export function analyzeResume(raw: ResumeContent, options: AtsOptions): AtsResult {
  const c = pruneContent(raw)
  const jd = options.jobDescription?.trim() ?? ''
  const keywords = jd
    ? analyzeKeywords(c, { jobDescription: jd, targetTitle: options.targetTitle })
    : null

  const byCategory: Record<CategoryId, Check[]> = {
    contact: contactChecks(c),
    structure: structureChecks(c),
    formatting: formattingChecks(c, options),
    content: contentChecks(c),
    keywords: keywords ? keywords.checks : [],
    fileReadiness: fileChecks(c, options),
  }

  const categories: CategoryScore[] = (Object.keys(CATEGORY_WEIGHTS) as (keyof typeof CATEGORY_WEIGHTS)[]).map((id) => ({
    id,
    label: CATEGORY_LABELS[id],
    weight: CATEGORY_WEIGHTS[id],
    score: id === 'keywords' && !keywords ? null : id === 'keywords' && keywords ? keywords.score : categoryScore(byCategory[id]),
  }))

  const applicable = categories.filter((x) => x.score !== null)
  const totalWeight = applicable.reduce((s, x) => s + x.weight, 0)
  const overall = Math.round(applicable.reduce((s, x) => s + (x.score ?? 0) * x.weight, 0) / totalWeight)

  const checks = (Object.values(byCategory) as Check[][]).flat()
  const order: Record<CheckStatus, number> = { critical: 0, warning: 1, info: 2, pass: 3 }
  const recommendations = checks
    .filter((x) => x.recommendation && (x.status === 'critical' || x.status === 'warning'))
    .sort((a, b) => order[a.status] - order[b.status])
    .map((x) => x.recommendation as string)
  if (keywords && keywords.missing.length > 0) {
    recommendations.push(
      'Only add missing keywords if they truthfully describe your experience; never claim skills you do not have.',
    )
  }

  return {
    overall, label: scoreLabel(overall), categories, checks, keywords, recommendations,
    disclaimer: ATS_DISCLAIMER,
  }
}
