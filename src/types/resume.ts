import type { z } from 'zod'
import type {
  achievementSchema,
  awardSchema,
  certificationSchema,
  courseSchema,
  educationSchema,
  experienceSchema,
  languageSchema,
  organizationSchema,
  personalSchema,
  projectSchema,
  publicationSchema,
  resumeContentSchema,
  resumeSettingsSchema,
  skillSchema,
  volunteerSchema,
} from '@/lib/validations/resume'

export type Experience = z.infer<typeof experienceSchema>
export type Education = z.infer<typeof educationSchema>
export type Project = z.infer<typeof projectSchema>
export type Skill = z.infer<typeof skillSchema>
export type Language = z.infer<typeof languageSchema>
export type Certification = z.infer<typeof certificationSchema>
export type Award = z.infer<typeof awardSchema>
export type Publication = z.infer<typeof publicationSchema>
export type Volunteer = z.infer<typeof volunteerSchema>
export type Organization = z.infer<typeof organizationSchema>
export type Course = z.infer<typeof courseSchema>
export type Achievement = z.infer<typeof achievementSchema>
export type Personal = z.infer<typeof personalSchema>

export type ResumeContent = z.infer<typeof resumeContentSchema>
export type ResumeSettings = z.infer<typeof resumeSettingsSchema>

export type ResumeStatus = 'draft' | 'completed' | 'archived'

/** Sections stored as repeatable records, both in resumes and in the master profile. */
export interface SectionMap {
  experience: Experience
  education: Education
  skill: Skill
  project: Project
  language: Language
  certification: Certification
  award: Award
  publication: Publication
  volunteer: Volunteer
  organization: Organization
  course: Course
  achievement: Achievement
}
export type ProfileSection = keyof SectionMap

export interface Resume {
  id: string
  userId: string
  title: string
  targetPosition: string
  targetCompany: string
  templateId: string | null
  language: 'en' | 'id'
  content: ResumeContent
  settings: ResumeSettings
  status: ResumeStatus
  isDefault: boolean
  revision: number
  createdAt: string
  updatedAt: string
}

export interface ResumeVersion {
  id: string
  resumeId: string
  versionNumber: number
  content: ResumeContent
  settings: ResumeSettings
  changeDescription: string
  createdAt: string
}

export interface ResumeTemplate {
  id: string
  name: string
  slug: string
  description: string
  category: string
  configuration: Record<string, unknown>
}

export interface Profile {
  id: string
  fullName: string
  professionalTitle: string
  email: string
  phone: string
  location: string
  address: string
  linkedinUrl: string
  githubUrl: string
  portfolioUrl: string
  websiteUrl: string
  professionalSummary: string
}

export interface UserSettings {
  theme: 'light' | 'dark' | 'system'
  language: 'en' | 'id'
  defaultTemplate: string
  autosaveEnabled: boolean
}
