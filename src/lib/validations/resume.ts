import { z } from 'zod'

/** Empty string or a valid http(s) URL. */
export const optionalUrl = z
  .string()
  .max(300, 'Must be 300 characters or fewer')
  .refine((v) => v === '' || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), {
    message: 'Enter a valid URL starting with http:// or https://',
  })

/** Empty string or YYYY-MM. */
export const optionalMonth = z
  .string()
  .refine((v) => v === '' || /^\d{4}-(0[1-9]|1[0-2])$/.test(v), {
    message: 'Use the YYYY-MM format',
  })

const text = (max: number, label = 'Value') =>
  z.string().max(max, `${label} must be ${max} characters or fewer`)

const longText = (max = 4000) => text(max, 'Text')

export const experienceSchema = z
  .object({
    id: z.string().min(1),
    title: text(120, 'Job title'),
    company: text(120, 'Company'),
    location: text(120, 'Location'),
    employmentType: text(40),
    startDate: optionalMonth,
    endDate: optionalMonth,
    current: z.boolean(),
    responsibilities: longText(),
    achievements: longText(),
  })
  .refine((v) => v.current || v.startDate === '' || v.endDate === '' || v.endDate >= v.startDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  })

export const educationSchema = z
  .object({
    id: z.string().min(1),
    institution: text(160, 'Institution'),
    degree: text(120, 'Degree'),
    field: text(120, 'Field of study'),
    startDate: optionalMonth,
    endDate: optionalMonth,
    gpa: text(20, 'GPA'),
    description: longText(2000),
  })
  .refine((v) => v.startDate === '' || v.endDate === '' || v.endDate >= v.startDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  })

export const projectSchema = z
  .object({
    id: z.string().min(1),
    name: text(120, 'Project name'),
    description: longText(),
    role: text(120, 'Role'),
    technologies: text(300, 'Technologies'),
    githubUrl: optionalUrl,
    demoUrl: optionalUrl,
    startDate: optionalMonth,
    endDate: optionalMonth,
  })
  .refine((v) => v.startDate === '' || v.endDate === '' || v.endDate >= v.startDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  })

export const skillSchema = z.object({
  id: z.string().min(1),
  name: text(80, 'Skill name'),
  category: text(60, 'Category'),
  level: text(30),
})

export const languageSchema = z.object({
  id: z.string().min(1),
  name: text(60, 'Language'),
  level: text(40, 'Proficiency'),
})

export const certificationSchema = z
  .object({
    id: z.string().min(1),
    name: text(160, 'Certification'),
    issuer: text(160, 'Issuer'),
    issueDate: optionalMonth,
    expirationDate: optionalMonth,
    credentialId: text(120),
    credentialUrl: optionalUrl,
  })
  .refine((v) => v.issueDate === '' || v.expirationDate === '' || v.expirationDate >= v.issueDate, {
    message: 'Expiration cannot be before issue date',
    path: ['expirationDate'],
  })

export const awardSchema = z.object({
  id: z.string().min(1),
  title: text(160, 'Title'),
  issuer: text(160, 'Issuer'),
  date: optionalMonth,
  description: longText(1500),
})

export const publicationSchema = z.object({
  id: z.string().min(1),
  title: text(200, 'Title'),
  publisher: text(160, 'Publisher'),
  date: optionalMonth,
  url: optionalUrl,
  description: longText(1500),
})

export const volunteerSchema = z.object({
  id: z.string().min(1),
  role: text(120, 'Role'),
  organization: text(160, 'Organization'),
  startDate: optionalMonth,
  endDate: optionalMonth,
  description: longText(2000),
})

export const organizationSchema = z.object({
  id: z.string().min(1),
  name: text(160, 'Organization'),
  role: text(120, 'Role'),
  startDate: optionalMonth,
  endDate: optionalMonth,
  description: longText(1500),
})

export const courseSchema = z.object({
  id: z.string().min(1),
  name: text(160, 'Course'),
  provider: text(160, 'Provider'),
  date: optionalMonth,
})

export const achievementSchema = z.object({
  id: z.string().min(1),
  title: text(160, 'Title'),
  description: longText(1500),
})

export const personalSchema = z.object({
  fullName: text(120, 'Full name'),
  title: text(120, 'Professional title'),
  email: z
    .string()
    .max(254)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address'),
  phone: z
    .string()
    .max(40)
    .refine((v) => v === '' || /^[+()\-.\s\d]{6,40}$/.test(v), 'Enter a valid phone number'),
  location: text(120, 'Location'),
  linkedin: optionalUrl,
  github: optionalUrl,
  portfolio: optionalUrl,
  website: optionalUrl,
})

export const summarySchema = z.string().max(3000, 'Summary must be 3000 characters or fewer')

export const resumeContentSchema = z.object({
  personal: personalSchema,
  summary: summarySchema,
  experience: z.array(experienceSchema).max(30),
  education: z.array(educationSchema).max(20),
  skills: z.array(skillSchema).max(100),
  projects: z.array(projectSchema).max(30),
  certifications: z.array(certificationSchema).max(30),
  languages: z.array(languageSchema).max(20),
  awards: z.array(awardSchema).max(30),
  publications: z.array(publicationSchema).max(30),
  volunteer: z.array(volunteerSchema).max(30),
  organizations: z.array(organizationSchema).max(30),
})

export const resumeSettingsSchema = z.object({
  templateSlug: z.string().max(60),
  fontScale: z.number().min(0.85).max(1.15),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
})

export const resumeMetaSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120, 'Title must be 120 characters or fewer'),
  targetPosition: text(120, 'Target position'),
  targetCompany: text(120, 'Target company'),
})

export const renameSchema = z.object({
  title: resumeMetaSchema.shape.title,
})
