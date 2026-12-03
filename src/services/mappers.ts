import type {
  Profile, ProfileSection, Resume, ResumeStatus, ResumeTemplate, ResumeVersion, SectionMap, UserSettings,
} from '@/types/resume'
import { normalizeContent, normalizeSettings, sectionFactories } from '@/lib/utilities/resume'

export interface ResumeRow {
  id: string; user_id: string; title: string; target_position: string; target_company: string
  template_id: string | null; language: 'en' | 'id'; content: unknown; settings: unknown
  status: ResumeStatus; is_default: boolean; revision: number; created_at: string; updated_at: string
}
export interface VersionRow {
  id: string; resume_id: string; version_number: number; content: unknown; settings: unknown
  change_description: string; created_at: string
}
export interface TemplateRow {
  id: string; name: string; slug: string; description: string; category: string; configuration: Record<string, unknown>
}
export interface ProfileRow {
  id: string; full_name: string; professional_title: string; email: string; phone: string; location: string
  address: string; linkedin_url: string; github_url: string; portfolio_url: string; website_url: string
  professional_summary: string
}
export interface ProfileItemRow { id: string; section: ProfileSection; position: number; data: unknown }
export interface SettingsRow { theme: UserSettings['theme']; language: UserSettings['language']; default_template: string; autosave_enabled: boolean }

export const toResume = (r: ResumeRow): Resume => ({
  id: r.id, userId: r.user_id, title: r.title, targetPosition: r.target_position, targetCompany: r.target_company,
  templateId: r.template_id, language: r.language, content: normalizeContent(r.content),
  settings: normalizeSettings(r.settings), status: r.status, isDefault: r.is_default, revision: r.revision,
  createdAt: r.created_at, updatedAt: r.updated_at,
})

export const toVersion = (r: VersionRow): ResumeVersion => ({
  id: r.id, resumeId: r.resume_id, versionNumber: r.version_number, content: normalizeContent(r.content),
  settings: normalizeSettings(r.settings), changeDescription: r.change_description, createdAt: r.created_at,
})

export const toTemplate = (r: TemplateRow): ResumeTemplate => ({
  id: r.id, name: r.name, slug: r.slug, description: r.description, category: r.category,
  configuration: r.configuration ?? {},
})

export const toProfile = (r: ProfileRow): Profile => ({
  id: r.id, fullName: r.full_name, professionalTitle: r.professional_title, email: r.email, phone: r.phone,
  location: r.location, address: r.address, linkedinUrl: r.linkedin_url, githubUrl: r.github_url,
  portfolioUrl: r.portfolio_url, websiteUrl: r.website_url, professionalSummary: r.professional_summary,
})

export const toProfileRow = (p: Partial<Omit<Profile, 'id'>>): Partial<Omit<ProfileRow, 'id'>> => {
  const out: Partial<Omit<ProfileRow, 'id'>> = {}
  if (p.fullName !== undefined) out.full_name = p.fullName
  if (p.professionalTitle !== undefined) out.professional_title = p.professionalTitle
  if (p.email !== undefined) out.email = p.email
  if (p.phone !== undefined) out.phone = p.phone
  if (p.location !== undefined) out.location = p.location
  if (p.address !== undefined) out.address = p.address
  if (p.linkedinUrl !== undefined) out.linkedin_url = p.linkedinUrl
  if (p.githubUrl !== undefined) out.github_url = p.githubUrl
  if (p.portfolioUrl !== undefined) out.portfolio_url = p.portfolioUrl
  if (p.websiteUrl !== undefined) out.website_url = p.websiteUrl
  if (p.professionalSummary !== undefined) out.professional_summary = p.professionalSummary
  return out
}

export function toItem<S extends ProfileSection>(section: S, r: ProfileItemRow): SectionMap[S] {
  const base = sectionFactories[section]() as SectionMap[S]
  const data = (typeof r.data === 'object' && r.data !== null ? r.data : {}) as Record<string, unknown>
  const merged: Record<string, unknown> = { ...base }
  for (const k of Object.keys(base)) {
    if (data[k] !== undefined && typeof data[k] === typeof (base as Record<string, unknown>)[k]) merged[k] = data[k]
  }
  merged.id = r.id
  return merged as SectionMap[S]
}

export const toSettings = (r: SettingsRow): UserSettings => ({
  theme: r.theme, language: r.language, defaultTemplate: r.default_template, autosaveEnabled: r.autosave_enabled,
})
