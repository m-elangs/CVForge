import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ErrorState, PageHeader, Spinner } from '@/components/common/common'
import {
  AchievementForm, AddItemButton, AwardForm, CertificationForm, CourseForm, EducationForm, ExperienceForm,
  ItemShell, LanguageForm, OrganizationForm, PersonalFields, ProjectForm, PublicationForm, SkillForm, SummaryField,
  VolunteerForm,
} from '@/components/editor/SectionEditors'
import {
  useCreateItem, useDeleteItem, useProfile, useProfileItems, useReorderItems, useUpdateItem, useUpdateProfile,
} from '@/hooks/queries'
import { moveItem, sectionFactories } from '@/lib/utilities/resume'
import { personalSchema, summarySchema } from '@/lib/validations/resume'
import type { Personal, ProfileSection, SectionMap } from '@/types/resume'

type Tab =
  | 'personal' | 'summary' | 'experience' | 'education' | 'projects' | 'skills'
  | 'languages' | 'certifications' | 'additional'

const TABS: { id: Tab; label: string }[] = [
  { id: 'personal', label: 'Personal' },
  { id: 'summary', label: 'Summary' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'languages', label: 'Languages' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'additional', label: 'Additional' },
]

function ProfileSectionList<S extends ProfileSection>({
  section, title, addLabel, items, titleOf, renderForm,
}: {
  section: S
  title: string
  addLabel: string
  items: SectionMap[S][]
  titleOf: (item: SectionMap[S]) => string
  renderForm: (item: SectionMap[S], onChange: (next: SectionMap[S]) => void) => React.ReactNode
}) {
  const create = useCreateItem<S>()
  const update = useUpdateItem<S>()
  const del = useDeleteItem()
  const reorder = useReorderItems()

  const [drafts, setDrafts] = useState<SectionMap[S][]>(items)
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    setDrafts(items)
    setDirtyIds(new Set())
  }, [items])

  const handleAdd = async () => {
    const fresh = sectionFactories[section]()
    await create.mutateAsync({ section, item: fresh, position: drafts.length })
  }

  const handleChange = (index: number, next: SectionMap[S]) => {
    setDrafts((prev) => prev.map((it, i) => (i === index ? next : it)))
    setDirtyIds((prev) => new Set(prev).add(next.id))
  }

  const handleSave = async (item: SectionMap[S]) => {
    await update.mutateAsync({ section, item })
    setDirtyIds((prev) => {
      const next = new Set(prev)
      next.delete(item.id)
      return next
    })
  }

  const handleMove = async (from: number, dir: -1 | 1) => {
    const next = moveItem(drafts, from, from + dir)
    setDrafts(next)
    await reorder.mutateAsync(next.map((x) => x.id))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        <AddItemButton label={addLabel} onClick={() => void handleAdd()} />
      </div>
      {drafts.length === 0 ? (
        <p className="rounded-md border border-dashed border-input p-6 text-center text-sm text-muted-foreground">
          No {title.toLowerCase()} records yet. Add one above or skip this section for now.
        </p>
      ) : (
        <div className="space-y-3">
          {drafts.map((item, idx) => (
            <ItemShell
              key={item.id}
              title={titleOf(item)}
              index={idx}
              total={drafts.length}
              onMove={(d) => void handleMove(idx, d)}
              onDelete={() => void del.mutateAsync(item.id)}
            >
              {renderForm(item, (next) => handleChange(idx, next))}
              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  variant={dirtyIds.has(item.id) ? 'default' : 'outline'}
                  loading={update.isPending}
                  onClick={() => void handleSave(item)}
                >
                  <Save className="h-3.5 w-3.5" /> {dirtyIds.has(item.id) ? 'Save changes' : 'Saved'}
                </Button>
              </div>
            </ItemShell>
          ))}
        </div>
      )}
    </div>
  )
}

export function ProfilePage() {
  const profileQuery = useProfile()
  const itemsQuery = useProfileItems()
  const updateProfile = useUpdateProfile()

  const [tab, setTab] = useState<Tab>('personal')
  const [personal, setPersonal] = useState<Personal>({
    fullName: '', title: '', email: '', phone: '', location: '', linkedin: '', github: '', portfolio: '', website: '',
  })
  const [address, setAddress] = useState('')
  const [summary, setSummary] = useState('')

  useEffect(() => {
    const p = profileQuery.data
    if (!p) return
    setPersonal({
      fullName: p.fullName, title: p.professionalTitle, email: p.email, phone: p.phone, location: p.location,
      linkedin: p.linkedinUrl, github: p.githubUrl, portfolio: p.portfolioUrl, website: p.websiteUrl,
    })
    setAddress(p.address)
    setSummary(p.professionalSummary)
  }, [profileQuery.data])

  const savePersonal = async () => {
    const parsed = personalSchema.safeParse(personal)
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Please check your personal details.')
      return
    }
    await updateProfile.mutateAsync({
      fullName: personal.fullName,
      professionalTitle: personal.title,
      email: personal.email,
      phone: personal.phone,
      location: personal.location,
      address,
      linkedinUrl: personal.linkedin,
      githubUrl: personal.github,
      portfolioUrl: personal.portfolio,
      websiteUrl: personal.website,
    })
  }

  const saveSummary = async () => {
    const parsed = summarySchema.safeParse(summary)
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Summary is too long.')
      return
    }
    await updateProfile.mutateAsync({ professionalSummary: summary })
  }

  if (profileQuery.isLoading || itemsQuery.isLoading) return <Spinner label="Loading profile" />
  if (profileQuery.isError || itemsQuery.isError) {
    return (
      <ErrorState
        message="Could not load your profile."
        onRetry={() => { void profileQuery.refetch(); void itemsQuery.refetch() }}
      />
    )
  }

  const items = itemsQuery.data!

  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Your centralized career information. Save incomplete sections anytime and reuse them across multiple resumes."
      />

      <div className="mb-6 flex flex-wrap gap-1.5 border-b border-border pb-3" role="tablist" aria-label="Profile sections">
        {TABS.map((t) => (
          <Button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            size="sm"
            variant={tab === t.id ? 'default' : 'ghost'}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          {tab === 'personal' && (
            <div className="space-y-4">
              <PersonalFields
                value={personal}
                onChange={setPersonal}
                includeAddress
                address={address}
                onAddressChange={setAddress}
              />
              <div className="flex justify-end">
                <Button loading={updateProfile.isPending} onClick={() => void savePersonal()}>
                  <Save className="h-4 w-4" /> Save personal info
                </Button>
              </div>
            </div>
          )}

          {tab === 'summary' && (
            <div className="space-y-4">
              <SummaryField value={summary} onChange={setSummary} />
              <div className="flex justify-end">
                <Button loading={updateProfile.isPending} onClick={() => void saveSummary()}>
                  <Save className="h-4 w-4" /> Save summary
                </Button>
              </div>
            </div>
          )}

          {tab === 'experience' && (
            <ProfileSectionList
              section="experience" title="Work Experience" addLabel="Add experience" items={items.experience}
              titleOf={(e) => [e.title, e.company].filter(Boolean).join(' at ')}
              renderForm={(v, onChange) => <ExperienceForm value={v} onChange={onChange} />}
            />
          )}

          {tab === 'education' && (
            <ProfileSectionList
              section="education" title="Education" addLabel="Add education" items={items.education}
              titleOf={(e) => [e.degree, e.institution].filter(Boolean).join(' — ')}
              renderForm={(v, onChange) => <EducationForm value={v} onChange={onChange} />}
            />
          )}

          {tab === 'projects' && (
            <ProfileSectionList
              section="project" title="Projects" addLabel="Add project" items={items.project}
              titleOf={(p) => p.name}
              renderForm={(v, onChange) => <ProjectForm value={v} onChange={onChange} />}
            />
          )}

          {tab === 'skills' && (
            <ProfileSectionList
              section="skill" title="Skills" addLabel="Add skill" items={items.skill}
              titleOf={(s) => s.name ? `${s.name} (${s.category || 'General'})` : ''}
              renderForm={(v, onChange) => <SkillForm value={v} onChange={onChange} />}
            />
          )}

          {tab === 'languages' && (
            <ProfileSectionList
              section="language" title="Languages" addLabel="Add language" items={items.language}
              titleOf={(l) => l.name}
              renderForm={(v, onChange) => <LanguageForm value={v} onChange={onChange} />}
            />
          )}

          {tab === 'certifications' && (
            <ProfileSectionList
              section="certification" title="Certifications" addLabel="Add certification" items={items.certification}
              titleOf={(c) => c.name}
              renderForm={(v, onChange) => <CertificationForm value={v} onChange={onChange} />}
            />
          )}

          {tab === 'additional' && (
            <div className="space-y-8">
              <ProfileSectionList
                section="award" title="Awards" addLabel="Add award" items={items.award}
                titleOf={(a) => a.title}
                renderForm={(v, onChange) => <AwardForm value={v} onChange={onChange} />}
              />
              <ProfileSectionList
                section="publication" title="Publications" addLabel="Add publication" items={items.publication}
                titleOf={(p) => p.title}
                renderForm={(v, onChange) => <PublicationForm value={v} onChange={onChange} />}
              />
              <ProfileSectionList
                section="volunteer" title="Volunteer Experience" addLabel="Add volunteer role" items={items.volunteer}
                titleOf={(v) => [v.role, v.organization].filter(Boolean).join(' at ')}
                renderForm={(v, onChange) => <VolunteerForm value={v} onChange={onChange} />}
              />
              <ProfileSectionList
                section="organization" title="Organizations" addLabel="Add organization" items={items.organization}
                titleOf={(o) => o.name}
                renderForm={(v, onChange) => <OrganizationForm value={v} onChange={onChange} />}
              />
              <ProfileSectionList
                section="course" title="Courses" addLabel="Add course" items={items.course}
                titleOf={(c) => c.name}
                renderForm={(v, onChange) => <CourseForm value={v} onChange={onChange} />}
              />
              <ProfileSectionList
                section="achievement" title="Relevant Achievements" addLabel="Add achievement" items={items.achievement}
                titleOf={(a) => a.title}
                renderForm={(v, onChange) => <AchievementForm value={v} onChange={onChange} />}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
