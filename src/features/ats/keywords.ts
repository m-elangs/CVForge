import type { ResumeContent } from '@/types/resume'
import { toBullets } from '@/lib/utilities/resume'
import type { Check } from './engine'

export interface KeywordAnalysis {
  /** Keywords extracted from the job description. */
  extracted: string[]
  matched: string[]
  missing: string[]
  /** Skills listed in the resume's skills section. */
  resumeSkills: string[]
  /** Missing keywords that are recognised skills — only add if you genuinely have them. */
  potentialMissingSkills: string[]
  /** 0–100 percent of extracted keywords found in the resume. */
  coverage: number
  score: number
  checks: Check[]
}

const STOPWORDS = new Set((
  'a about above after again all also am an and any are as at be because been before being below between both but by ' +
  'can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its ' +
  'just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these ' +
  'they this those through to too under until up us very was we were what when where which while who whom why will with would you your ' +
  'ability able across including etc experience experienced work working years year strong excellent good great plus ' +
  'looking join team teams role roles job candidate candidates company responsibilities requirements required preferred qualifications ' +
  'must need needs using use used within without well new help build building develop developing knowledge understanding skills skill ' +
  'degree bachelor master related field relevant nice have has become opportunity us we you our will'
).split(/\s+/))

/** Recognised skills / tools used to flag "potentially relevant missing skills". */
export const KNOWN_SKILLS = new Set((
  'javascript typescript python java c++ c# go golang rust ruby php swift kotlin scala sql nosql html css sass tailwind ' +
  'react angular vue svelte nextjs node.js nodejs express django flask fastapi spring laravel rails graphql rest api ' +
  'postgresql postgres mysql mongodb redis elasticsearch kafka rabbitmq docker kubernetes terraform ansible aws azure gcp ' +
  'linux git github gitlab ci/cd jenkins agile scrum jira figma sketch photoshop illustrator excel tableau powerbi ' +
  'pandas numpy scikit-learn tensorflow pytorch spark hadoop airflow dbt etl analytics statistics seo sem ' +
  'communication leadership management marketing sales accounting budgeting forecasting salesforce hubspot sap ' +
  'testing jest vitest playwright cypress selenium devops microservices oauth security cloud'
).split(/\s+/))

/** Tokenise preserving tech tokens like c++, c#, node.js, ci/cd. */
export function tokenize(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z][a-z0-9+#./-]*[a-z0-9+#]|[a-z]/g) ?? []
  return raw.map((t) => t.replace(/^[./-]+|[./-]+$/g, '')).filter(Boolean)
}

export function stem(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y'
  if (word.length > 4 && word.endsWith('ing')) return word.slice(0, -3)
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1)
  return word
}

/** Extract the most meaningful keywords from a job description. */
export function extractKeywords(jobDescription: string, targetTitle = '', limit = 25): string[] {
  const freq = new Map<string, { count: number; display: string }>()
  const titleStems = new Set(tokenize(targetTitle).map(stem))
  for (const token of tokenize(jobDescription)) {
    if (STOPWORDS.has(token) || token.length < 2) continue
    if (/^\d+$/.test(token)) continue
    if (token.length < 3 && !KNOWN_SKILLS.has(token) && !['c', 'r', 'go', 'ai', 'ml', 'qa', 'ui', 'ux'].includes(token)) continue
    const key = stem(token)
    const entry = freq.get(key) ?? { count: 0, display: token }
    entry.count += 1
    freq.set(key, entry)
  }
  const scored = [...freq.entries()].map(([key, v]) => ({
    key,
    display: v.display,
    score: v.count + (KNOWN_SKILLS.has(v.display) || KNOWN_SKILLS.has(key) ? 2 : 0) + (titleStems.has(key) ? 2 : 0),
  }))
  return scored
    .sort((a, b) => b.score - a.score || a.display.localeCompare(b.display))
    .slice(0, limit)
    .map((s) => s.display)
}

export function resumeText(c: ResumeContent): string {
  return [
    c.personal.title,
    c.summary,
    ...c.experience.flatMap((e) => [e.title, e.company, ...toBullets(e.responsibilities), ...toBullets(e.achievements)]),
    ...c.education.flatMap((e) => [e.degree, e.field, e.institution, e.description]),
    ...c.skills.map((s) => s.name),
    ...c.projects.flatMap((p) => [p.name, p.technologies, ...toBullets(p.description)]),
    ...c.certifications.map((x) => `${x.name} ${x.issuer}`),
    ...c.languages.map((x) => x.name),
    ...c.awards.map((x) => `${x.title} ${x.description}`),
    ...c.publications.map((x) => x.title),
    ...c.volunteer.map((x) => `${x.role} ${x.description}`),
    ...c.organizations.map((x) => `${x.name} ${x.role}`),
  ].join(' \n ')
}

export function analyzeKeywords(
  c: ResumeContent,
  opts: { jobDescription: string; targetTitle?: string },
): KeywordAnalysis {
  const extracted = extractKeywords(opts.jobDescription, opts.targetTitle ?? '')
  const haystack = new Set(tokenize(resumeText(c)).map(stem))
  const matched: string[] = []
  const missing: string[] = []
  for (const k of extracted) (haystack.has(stem(k)) ? matched : missing).push(k)

  const coverage = extracted.length === 0 ? 0 : Math.round((matched.length / extracted.length) * 100)
  const resumeSkills = c.skills.map((s) => s.name.trim()).filter(Boolean)
  const potentialMissingSkills = missing.filter((k) => KNOWN_SKILLS.has(k) || KNOWN_SKILLS.has(stem(k)))

  const checks: Check[] = []
  if (extracted.length === 0) {
    checks.push({
      id: 'kw-extract', category: 'keywords', weight: 1, status: 'warning',
      title: 'Job description keywords', detail: 'No meaningful keywords could be extracted.',
      recommendation: 'Paste the full job description for a meaningful comparison.',
    })
  } else {
    checks.push({
      id: 'kw-coverage', category: 'keywords', weight: 1,
      status: coverage >= 60 ? 'pass' : coverage >= 35 ? 'warning' : 'critical',
      title: 'Keyword coverage',
      detail: `${matched.length} of ${extracted.length} job-description keywords appear in your resume (${coverage}%).`,
      recommendation:
        coverage >= 60 ? undefined : 'Review the missing keywords and reflect only those that truthfully describe your experience.',
    })
  }
  return {
    extracted, matched, missing, resumeSkills, potentialMissingSkills,
    coverage, score: coverage, checks,
  }
}
