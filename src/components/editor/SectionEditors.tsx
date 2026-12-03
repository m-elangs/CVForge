import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/input'
import { Field } from '@/components/common/common'
import type {
  Achievement, Award, Certification, Course, Education, Experience, Language, Organization, Personal, Project,
  Publication, Skill, Volunteer,
} from '@/types/resume'

export function PersonalFields({
  value, onChange, prefix = 'p', includeAddress, address, onAddressChange,
}: {
  value: Personal
  onChange: (next: Personal) => void
  prefix?: string
  includeAddress?: boolean
  address?: string
  onAddressChange?: (addr: string) => void
}) {
  const set = <K extends keyof Personal>(k: K, v: Personal[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor={`${prefix}-fullName`}>
        <Input id={`${prefix}-fullName`} value={value.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Jane Doe" />
      </Field>
      <Field label="Professional title" htmlFor={`${prefix}-title`}>
        <Input id={`${prefix}-title`} value={value.title} onChange={(e) => set('title', e.target.value)} placeholder="Senior Frontend Engineer" />
      </Field>
      <Field label="Email" htmlFor={`${prefix}-email`}>
        <Input id={`${prefix}-email`} type="email" value={value.email} onChange={(e) => set('email', e.target.value)} placeholder="jane@example.com" />
      </Field>
      <Field label="Phone" htmlFor={`${prefix}-phone`}>
        <Input id={`${prefix}-phone`} value={value.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+62 812 3456 7890" />
      </Field>
      <Field label="City & country" htmlFor={`${prefix}-location`}>
        <Input id={`${prefix}-location`} value={value.location} onChange={(e) => set('location', e.target.value)} placeholder="Jakarta, Indonesia" />
      </Field>
      {includeAddress && onAddressChange && (
        <Field label="Address (optional)" htmlFor={`${prefix}-address`}>
          <Input id={`${prefix}-address`} value={address ?? ''} onChange={(e) => onAddressChange(e.target.value)} placeholder="Street address (optional)" />
        </Field>
      )}
      <Field label="LinkedIn URL" htmlFor={`${prefix}-linkedin`}>
        <Input id={`${prefix}-linkedin`} type="url" value={value.linkedin} onChange={(e) => set('linkedin', e.target.value)} placeholder="https://linkedin.com/in/username" />
      </Field>
      <Field label="GitHub URL" htmlFor={`${prefix}-github`}>
        <Input id={`${prefix}-github`} type="url" value={value.github} onChange={(e) => set('github', e.target.value)} placeholder="https://github.com/username" />
      </Field>
      <Field label="Portfolio URL" htmlFor={`${prefix}-portfolio`}>
        <Input id={`${prefix}-portfolio`} type="url" value={value.portfolio} onChange={(e) => set('portfolio', e.target.value)} placeholder="https://yourportfolio.dev" />
      </Field>
      <Field label="Website URL" htmlFor={`${prefix}-website`}>
        <Input id={`${prefix}-website`} type="url" value={value.website} onChange={(e) => set('website', e.target.value)} placeholder="https://example.com" />
      </Field>
    </div>
  )
}

export function SummaryField({
  value, onChange, id = 'summary',
}: { value: string; onChange: (v: string) => void; id?: string }) {
  const len = value.trim().length
  const tone = len === 0 ? 'text-muted-foreground' : len >= 200 && len <= 800 ? 'text-success' : 'text-warning'
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
        <strong className="text-foreground">Suggested structure:</strong> [Role + years of experience] + [2–3 core strengths or technologies] + [1 measurable achievement or career focus]. Aim for 200–800 characters.
      </div>
      <Field label="Professional summary" htmlFor={id}>
        <Textarea
          id={id}
          rows={5}
          value={value}
          maxLength={3000}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Frontend engineer with 5 years of experience building accessible React and TypeScript applications…"
        />
      </Field>
      <div className={`flex justify-between text-xs ${tone}`}>
        <span>{len < 200 && len > 0 ? 'A little short — add 1–2 specific strengths or outcomes.' : len > 800 ? 'Consider trimming to keep it scannable.' : len >= 200 ? 'Great length for ATS and recruiters.' : 'Optional, but recommended.'}</span>
        <span className="tabular-nums">{len} / 3000</span>
      </div>
    </div>
  )
}

export function ItemShell({
  title, index, total, onMove, onDelete, children,
}: {
  title: string
  index: number
  total: number
  onMove: (dir: -1 | 1) => void
  onDelete: () => void
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2">
        <span className="truncate text-sm font-semibold">{title || `Item ${index + 1}`}</span>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" aria-label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" aria-label="Remove item" onClick={onDelete}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      {children}
    </div>
  )
}

export function ExperienceForm({ value, onChange }: { value: Experience; onChange: (next: Experience) => void }) {
  const set = <K extends keyof Experience>(k: K, v: Experience[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Job title" htmlFor={`exp-title-${value.id}`}>
        <Input id={`exp-title-${value.id}`} value={value.title} onChange={(e) => set('title', e.target.value)} placeholder="Software Engineer" />
      </Field>
      <Field label="Company" htmlFor={`exp-co-${value.id}`}>
        <Input id={`exp-co-${value.id}`} value={value.company} onChange={(e) => set('company', e.target.value)} placeholder="Acme Corp" />
      </Field>
      <Field label="Location" htmlFor={`exp-loc-${value.id}`}>
        <Input id={`exp-loc-${value.id}`} value={value.location} onChange={(e) => set('location', e.target.value)} placeholder="Remote / Jakarta" />
      </Field>
      <Field label="Employment type" htmlFor={`exp-type-${value.id}`}>
        <Select id={`exp-type-${value.id}`} value={value.employmentType} onChange={(e) => set('employmentType', e.target.value)}>
          <option value="Full-time">Full-time</option>
          <option value="Part-time">Part-time</option>
          <option value="Contract">Contract</option>
          <option value="Internship">Internship</option>
          <option value="Freelance">Freelance</option>
        </Select>
      </Field>
      <Field label="Start date (YYYY-MM)" htmlFor={`exp-start-${value.id}`}>
        <Input id={`exp-start-${value.id}`} type="month" value={value.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </Field>
      <Field label="End date (YYYY-MM)" htmlFor={`exp-end-${value.id}`}>
        <Input id={`exp-end-${value.id}`} type="month" value={value.endDate} disabled={value.current} onChange={(e) => set('endDate', e.target.value)} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <Checkbox checked={value.current} onChange={(e) => onChange({ ...value, current: e.target.checked, endDate: e.target.checked ? '' : value.endDate })} />
        <span>I currently work here</span>
      </label>
      <Field label="Responsibilities (one bullet per line)" htmlFor={`exp-resp-${value.id}`} className="sm:col-span-2">
        <Textarea id={`exp-resp-${value.id}`} rows={3} value={value.responsibilities} onChange={(e) => set('responsibilities', e.target.value)} placeholder="- Built customer-facing dashboard using React and TypeScript" />
      </Field>
      <Field label="Achievements (one bullet per line, include metrics)" htmlFor={`exp-ach-${value.id}`} className="sm:col-span-2">
        <Textarea id={`exp-ach-${value.id}`} rows={3} value={value.achievements} onChange={(e) => set('achievements', e.target.value)} placeholder="- Reduced page load time by 35%" />
      </Field>
    </div>
  )
}

export function EducationForm({ value, onChange }: { value: Education; onChange: (next: Education) => void }) {
  const set = <K extends keyof Education>(k: K, v: Education[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Institution" htmlFor={`edu-inst-${value.id}`} className="sm:col-span-2">
        <Input id={`edu-inst-${value.id}`} value={value.institution} onChange={(e) => set('institution', e.target.value)} placeholder="Universitas Indonesia" />
      </Field>
      <Field label="Degree" htmlFor={`edu-deg-${value.id}`}>
        <Input id={`edu-deg-${value.id}`} value={value.degree} onChange={(e) => set('degree', e.target.value)} placeholder="B.Sc." />
      </Field>
      <Field label="Field of study" htmlFor={`edu-field-${value.id}`}>
        <Input id={`edu-field-${value.id}`} value={value.field} onChange={(e) => set('field', e.target.value)} placeholder="Computer Science" />
      </Field>
      <Field label="Start date" htmlFor={`edu-start-${value.id}`}>
        <Input id={`edu-start-${value.id}`} type="month" value={value.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </Field>
      <Field label="End date" htmlFor={`edu-end-${value.id}`}>
        <Input id={`edu-end-${value.id}`} type="month" value={value.endDate} onChange={(e) => set('endDate', e.target.value)} />
      </Field>
      <Field label="GPA (optional)" htmlFor={`edu-gpa-${value.id}`}>
        <Input id={`edu-gpa-${value.id}`} value={value.gpa} onChange={(e) => set('gpa', e.target.value)} placeholder="3.8 / 4.0" />
      </Field>
      <Field label="Description / coursework (optional)" htmlFor={`edu-desc-${value.id}`} className="sm:col-span-2">
        <Textarea id={`edu-desc-${value.id}`} rows={2} value={value.description} onChange={(e) => set('description', e.target.value)} placeholder="Relevant coursework, honors, thesis…" />
      </Field>
    </div>
  )
}

export function ProjectForm({ value, onChange }: { value: Project; onChange: (next: Project) => void }) {
  const set = <K extends keyof Project>(k: K, v: Project[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Project name" htmlFor={`prj-name-${value.id}`}>
        <Input id={`prj-name-${value.id}`} value={value.name} onChange={(e) => set('name', e.target.value)} placeholder="CVForge" />
      </Field>
      <Field label="Role" htmlFor={`prj-role-${value.id}`}>
        <Input id={`prj-role-${value.id}`} value={value.role} onChange={(e) => set('role', e.target.value)} placeholder="Lead Developer" />
      </Field>
      <Field label="Technologies" htmlFor={`prj-tech-${value.id}`} className="sm:col-span-2">
        <Input id={`prj-tech-${value.id}`} value={value.technologies} onChange={(e) => set('technologies', e.target.value)} placeholder="React, TypeScript, PostgreSQL" />
      </Field>
      <Field label="Start date" htmlFor={`prj-start-${value.id}`}>
        <Input id={`prj-start-${value.id}`} type="month" value={value.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </Field>
      <Field label="End date" htmlFor={`prj-end-${value.id}`}>
        <Input id={`prj-end-${value.id}`} type="month" value={value.endDate} onChange={(e) => set('endDate', e.target.value)} />
      </Field>
      <Field label="GitHub URL" htmlFor={`prj-gh-${value.id}`}>
        <Input id={`prj-gh-${value.id}`} type="url" value={value.githubUrl} onChange={(e) => set('githubUrl', e.target.value)} placeholder="https://github.com/..." />
      </Field>
      <Field label="Live demo URL" htmlFor={`prj-demo-${value.id}`}>
        <Input id={`prj-demo-${value.id}`} type="url" value={value.demoUrl} onChange={(e) => set('demoUrl', e.target.value)} placeholder="https://..." />
      </Field>
      <Field label="Description (one bullet per line)" htmlFor={`prj-desc-${value.id}`} className="sm:col-span-2">
        <Textarea id={`prj-desc-${value.id}`} rows={3} value={value.description} onChange={(e) => set('description', e.target.value)} placeholder="- Built multi-user SaaS resume builder with version history" />
      </Field>
    </div>
  )
}

export function SkillForm({ value, onChange }: { value: Skill; onChange: (next: Skill) => void }) {
  const set = <K extends keyof Skill>(k: K, v: Skill[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Skill name" htmlFor={`sk-name-${value.id}`}>
        <Input id={`sk-name-${value.id}`} value={value.name} onChange={(e) => set('name', e.target.value)} placeholder="TypeScript" />
      </Field>
      <Field label="Category" htmlFor={`sk-cat-${value.id}`}>
        <Input id={`sk-cat-${value.id}`} value={value.category} onChange={(e) => set('category', e.target.value)} placeholder="Frontend / Backend / Tools" />
      </Field>
      <Field label="Proficiency (optional)" htmlFor={`sk-lvl-${value.id}`}>
        <Select id={`sk-lvl-${value.id}`} value={value.level} onChange={(e) => set('level', e.target.value)}>
          <option value="">Not specified</option>
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
          <option value="Expert">Expert</option>
        </Select>
      </Field>
    </div>
  )
}

export function LanguageForm({ value, onChange }: { value: Language; onChange: (next: Language) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Language" htmlFor={`lg-name-${value.id}`}>
        <Input id={`lg-name-${value.id}`} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="English" />
      </Field>
      <Field label="Proficiency" htmlFor={`lg-lvl-${value.id}`}>
        <Select id={`lg-lvl-${value.id}`} value={value.level} onChange={(e) => onChange({ ...value, level: e.target.value })}>
          <option value="Native">Native</option>
          <option value="Fluent">Fluent</option>
          <option value="Professional">Professional</option>
          <option value="Conversational">Conversational</option>
          <option value="Basic">Basic</option>
        </Select>
      </Field>
    </div>
  )
}

export function CertificationForm({ value, onChange }: { value: Certification; onChange: (next: Certification) => void }) {
  const set = <K extends keyof Certification>(k: K, v: Certification[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Certification name" htmlFor={`ct-name-${value.id}`}>
        <Input id={`ct-name-${value.id}`} value={value.name} onChange={(e) => set('name', e.target.value)} placeholder="AWS Solutions Architect" />
      </Field>
      <Field label="Issuing organization" htmlFor={`ct-iss-${value.id}`}>
        <Input id={`ct-iss-${value.id}`} value={value.issuer} onChange={(e) => set('issuer', e.target.value)} placeholder="Amazon Web Services" />
      </Field>
      <Field label="Issue date" htmlFor={`ct-date-${value.id}`}>
        <Input id={`ct-date-${value.id}`} type="month" value={value.issueDate} onChange={(e) => set('issueDate', e.target.value)} />
      </Field>
      <Field label="Expiration date (optional)" htmlFor={`ct-exp-${value.id}`}>
        <Input id={`ct-exp-${value.id}`} type="month" value={value.expirationDate} onChange={(e) => set('expirationDate', e.target.value)} />
      </Field>
      <Field label="Credential ID (optional)" htmlFor={`ct-id-${value.id}`}>
        <Input id={`ct-id-${value.id}`} value={value.credentialId} onChange={(e) => set('credentialId', e.target.value)} />
      </Field>
      <Field label="Credential URL (optional)" htmlFor={`ct-url-${value.id}`}>
        <Input id={`ct-url-${value.id}`} type="url" value={value.credentialUrl} onChange={(e) => set('credentialUrl', e.target.value)} placeholder="https://..." />
      </Field>
    </div>
  )
}

export function AwardForm({ value, onChange }: { value: Award; onChange: (next: Award) => void }) {
  const set = <K extends keyof Award>(k: K, v: Award[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Award title" htmlFor={`aw-title-${value.id}`}>
        <Input id={`aw-title-${value.id}`} value={value.title} onChange={(e) => set('title', e.target.value)} />
      </Field>
      <Field label="Issuer" htmlFor={`aw-iss-${value.id}`}>
        <Input id={`aw-iss-${value.id}`} value={value.issuer} onChange={(e) => set('issuer', e.target.value)} />
      </Field>
      <Field label="Date" htmlFor={`aw-date-${value.id}`}>
        <Input id={`aw-date-${value.id}`} type="month" value={value.date} onChange={(e) => set('date', e.target.value)} />
      </Field>
      <Field label="Description" htmlFor={`aw-desc-${value.id}`} className="sm:col-span-2">
        <Textarea id={`aw-desc-${value.id}`} rows={2} value={value.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
    </div>
  )
}

export function PublicationForm({ value, onChange }: { value: Publication; onChange: (next: Publication) => void }) {
  const set = <K extends keyof Publication>(k: K, v: Publication[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Title" htmlFor={`pb-title-${value.id}`}>
        <Input id={`pb-title-${value.id}`} value={value.title} onChange={(e) => set('title', e.target.value)} />
      </Field>
      <Field label="Publisher" htmlFor={`pb-pub-${value.id}`}>
        <Input id={`pb-pub-${value.id}`} value={value.publisher} onChange={(e) => set('publisher', e.target.value)} />
      </Field>
      <Field label="Date" htmlFor={`pb-date-${value.id}`}>
        <Input id={`pb-date-${value.id}`} type="month" value={value.date} onChange={(e) => set('date', e.target.value)} />
      </Field>
      <Field label="URL" htmlFor={`pb-url-${value.id}`}>
        <Input id={`pb-url-${value.id}`} type="url" value={value.url} onChange={(e) => set('url', e.target.value)} />
      </Field>
      <Field label="Description" htmlFor={`pb-desc-${value.id}`} className="sm:col-span-2">
        <Textarea id={`pb-desc-${value.id}`} rows={2} value={value.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
    </div>
  )
}

export function VolunteerForm({ value, onChange }: { value: Volunteer; onChange: (next: Volunteer) => void }) {
  const set = <K extends keyof Volunteer>(k: K, v: Volunteer[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Role" htmlFor={`vl-role-${value.id}`}>
        <Input id={`vl-role-${value.id}`} value={value.role} onChange={(e) => set('role', e.target.value)} />
      </Field>
      <Field label="Organization" htmlFor={`vl-org-${value.id}`}>
        <Input id={`vl-org-${value.id}`} value={value.organization} onChange={(e) => set('organization', e.target.value)} />
      </Field>
      <Field label="Start date" htmlFor={`vl-s-${value.id}`}>
        <Input id={`vl-s-${value.id}`} type="month" value={value.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </Field>
      <Field label="End date" htmlFor={`vl-e-${value.id}`}>
        <Input id={`vl-e-${value.id}`} type="month" value={value.endDate} onChange={(e) => set('endDate', e.target.value)} />
      </Field>
      <Field label="Description" htmlFor={`vl-d-${value.id}`} className="sm:col-span-2">
        <Textarea id={`vl-d-${value.id}`} rows={2} value={value.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
    </div>
  )
}

export function OrganizationForm({ value, onChange }: { value: Organization; onChange: (next: Organization) => void }) {
  const set = <K extends keyof Organization>(k: K, v: Organization[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Organization" htmlFor={`og-name-${value.id}`}>
        <Input id={`og-name-${value.id}`} value={value.name} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <Field label="Role" htmlFor={`og-role-${value.id}`}>
        <Input id={`og-role-${value.id}`} value={value.role} onChange={(e) => set('role', e.target.value)} />
      </Field>
      <Field label="Start date" htmlFor={`og-s-${value.id}`}>
        <Input id={`og-s-${value.id}`} type="month" value={value.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </Field>
      <Field label="End date" htmlFor={`og-e-${value.id}`}>
        <Input id={`og-e-${value.id}`} type="month" value={value.endDate} onChange={(e) => set('endDate', e.target.value)} />
      </Field>
      <Field label="Description" htmlFor={`og-d-${value.id}`} className="sm:col-span-2">
        <Textarea id={`og-d-${value.id}`} rows={2} value={value.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
    </div>
  )
}

export function CourseForm({ value, onChange }: { value: Course; onChange: (next: Course) => void }) {
  const set = <K extends keyof Course>(k: K, v: Course[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Course name" htmlFor={`cs-name-${value.id}`}>
        <Input id={`cs-name-${value.id}`} value={value.name} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <Field label="Provider" htmlFor={`cs-prov-${value.id}`}>
        <Input id={`cs-prov-${value.id}`} value={value.provider} onChange={(e) => set('provider', e.target.value)} />
      </Field>
      <Field label="Date" htmlFor={`cs-date-${value.id}`}>
        <Input id={`cs-date-${value.id}`} type="month" value={value.date} onChange={(e) => set('date', e.target.value)} />
      </Field>
    </div>
  )
}

export function AchievementForm({ value, onChange }: { value: Achievement; onChange: (next: Achievement) => void }) {
  return (
    <div className="grid gap-3">
      <Field label="Achievement title" htmlFor={`ac-title-${value.id}`}>
        <Input id={`ac-title-${value.id}`} value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} />
      </Field>
      <Field label="Description" htmlFor={`ac-desc-${value.id}`}>
        <Textarea id={`ac-desc-${value.id}`} rows={2} value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} />
      </Field>
    </div>
  )
}

export function AddItemButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      <Plus className="h-4 w-4" /> {label}
    </Button>
  )
}
