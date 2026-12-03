import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, BookmarkPlus, CheckCircle2, Cloud, CloudOff, Download, Eye, History, Import, Loader2, RefreshCw,
  Save, ScanSearch,
} from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ErrorState, Field, Spinner } from '@/components/common/common'
import { ResumePreview } from '@/components/resume/ResumePreview'
import { ExportDialog } from '@/features/export/ExportDialog'
import {
  AddItemButton, AwardForm, CertificationForm, EducationForm, ExperienceForm, ItemShell, LanguageForm,
  OrganizationForm, PersonalFields, ProjectForm, PublicationForm, SkillForm, SummaryField, VolunteerForm,
} from '@/components/editor/SectionEditors'
import { TEMPLATES, getTemplate } from '@/features/templates/catalog'
import { computeCompleteness } from '@/features/resumes/completeness'
import {
  AutosaveController, draftKeyFor, readDraft, type SavePayload, type SaveStatus, type StoredDraft,
} from '@/features/resumes/autosave'
import {
  DEFAULT_SETTINGS, cloneContent, emptyContent, groupSkills, moveItem, newId, sectionFactories,
} from '@/lib/utilities/resume'
import { resumeMetaSchema } from '@/lib/validations/resume'
import { keys, useProfile, useProfileItems, useResume, useSettings, useTemplatesQuery } from '@/hooks/queries'
import * as resumeService from '@/services/resumes'
import { errorMessage } from '@/lib/errors'
import type { ResumeContent, ResumeSettings, ResumeStatus } from '@/types/resume'

const STEPS = [
  'Template',
  'Personal',
  'Summary',
  'Experience',
  'Education',
  'Skills',
  'Projects',
  'Additional',
  'Review',
] as const

export function ResumeEditorPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isNew = !id

  const resumeQuery = useResume(id)
  const profileQuery = useProfile()
  const itemsQuery = useProfileItems()
  const templatesQuery = useTemplatesQuery()
  const settingsQuery = useSettings()

  const [step, setStep] = useState(0)
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit')

  // Core editable document state
  const [title, setTitle] = useState('Untitled Resume')
  const [targetPosition, setTargetPosition] = useState('')
  const [targetCompany, setTargetCompany] = useState('')
  const [language, setLanguage] = useState<'en' | 'id'>('en')
  const [status, setStatus] = useState<ResumeStatus>('draft')
  const [content, setContent] = useState<ResumeContent>(() => emptyContent())
  const [settings, setSettings] = useState<ResumeSettings>(() => ({
    ...DEFAULT_SETTINGS,
    templateSlug: searchParams.get('template') || DEFAULT_SETTINGS.templateSlug,
  }))

  const [initialized, setInitialized] = useState(false)
  const [creating, setCreating] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveError, setSaveError] = useState<string | undefined>()
  const [recoverableDraft, setRecoverableDraft] = useState<StoredDraft | null>(null)

  const [checkpointOpen, setCheckpointOpen] = useState(false)
  const [checkpointNote, setCheckpointNote] = useState('')
  const [checkpointSaving, setCheckpointSaving] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const controllerRef = useRef<AutosaveController | null>(null)
  const autosaveEnabled = settingsQuery.data?.autosaveEnabled ?? true

  const templateIdForSlug = useCallback(
    (slug: string) => templatesQuery.data?.find((t) => t.slug === slug)?.id ?? null,
    [templatesQuery.data],
  )

  const currentPayload = useMemo<SavePayload>(
    () => ({
      title: title.trim() || 'Untitled Resume',
      targetPosition,
      targetCompany,
      templateId: templateIdForSlug(settings.templateSlug),
      language,
      content,
      settings,
      status,
    }),
    [title, targetPosition, targetCompany, templateIdForSlug, settings, language, content, status],
  )

  // Initialize from loaded resume (edit mode) or user default template (new mode)
  useEffect(() => {
    if (isNew) {
      if (!initialized && settingsQuery.data) {
        const requested = searchParams.get('template')
        const slug = requested || settingsQuery.data.defaultTemplate || DEFAULT_SETTINGS.templateSlug
        setSettings((prev) => ({ ...prev, templateSlug: getTemplate(slug).slug }))
        setLanguage(settingsQuery.data.language)
        setInitialized(true)
      }
      return
    }
    const r = resumeQuery.data
    if (!r) return
    setTitle(r.title)
    setTargetPosition(r.targetPosition)
    setTargetCompany(r.targetCompany)
    setLanguage(r.language)
    setStatus(r.status)
    setContent(cloneContent(r.content))
    setSettings({ ...r.settings })

    // Check for unsaved local draft from an interrupted session
    const draft = readDraft(window.localStorage, draftKeyFor(r.id))
    if (draft && draft.baseRevision === r.revision) {
      setRecoverableDraft(draft)
    } else {
      setRecoverableDraft(null)
    }

    const ctrl = new AutosaveController({
      initialRevision: r.revision,
      initialPayload: {
        title: r.title,
        targetPosition: r.targetPosition,
        targetCompany: r.targetCompany,
        templateId: r.templateId,
        language: r.language,
        content: cloneContent(r.content),
        settings: { ...r.settings },
        status: r.status,
      },
      storage: window.localStorage,
      draftKey: draftKeyFor(r.id),
      onStatus: (s, info) => {
        setSaveStatus(s)
        setSaveError(info.error)
        if (s === 'saved') {
          void qc.invalidateQueries({ queryKey: keys.resumes })
        }
      },
      save: async (payload, expectedRevision, opts) => {
        const saved = await resumeService.saveResume(r.id, expectedRevision, payload, opts)
        return { revision: saved.revision }
      },
    })
    controllerRef.current?.dispose()
    controllerRef.current = ctrl
    setSaveStatus('saved')
    setInitialized(true)

    return () => {
      ctrl.dispose()
      controllerRef.current = null
    }
  }, [isNew, resumeQuery.data, settingsQuery.data, searchParams, initialized, qc])

  // Feed edits to AutosaveController when editing an existing resume
  useEffect(() => {
    if (isNew || !initialized || !controllerRef.current) return
    if (autosaveEnabled) {
      controllerRef.current.update(currentPayload)
    } else if (controllerRef.current.hasUnsavedChanges) {
      setSaveStatus('unsaved')
    }
  }, [isNew, initialized, autosaveEnabled, currentPayload])

  // Flush pending changes on unmount when possible
  useEffect(() => {
    return () => {
      const ctrl = controllerRef.current
      if (ctrl && ctrl.hasUnsavedChanges) {
        void ctrl.flush()
      }
    }
  }, [])

  const createNewResume = async (): Promise<string | null> => {
    const parsed = resumeMetaSchema.safeParse({ title, targetPosition, targetCompany })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Please enter a resume title.')
      return null
    }
    setCreating(true)
    try {
      const created = await resumeService.createResume({
        title: parsed.data.title,
        targetPosition: parsed.data.targetPosition,
        targetCompany: parsed.data.targetCompany,
        templateId: templateIdForSlug(settings.templateSlug),
        language,
        content,
        settings,
      })
      void qc.invalidateQueries({ queryKey: keys.resumes })
      toast.success('Resume created')
      navigate(`/resumes/${created.id}/edit`, { replace: true })
      return created.id
    } catch (e) {
      toast.error(errorMessage(e))
      return null
    } finally {
      setCreating(false)
    }
  }

  const handleManualSave = async () => {
    if (isNew) {
      await createNewResume()
      return
    }
    const ctrl = controllerRef.current
    if (!ctrl) return
    ctrl.update(currentPayload)
    const ok = await ctrl.flush()
    if (ok) toast.success('All changes saved')
  }

  const handleSaveCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isNew) {
      await createNewResume()
      setCheckpointOpen(false)
      return
    }
    const ctrl = controllerRef.current
    if (!ctrl) return
    setCheckpointSaving(true)
    try {
      ctrl.update(currentPayload)
      const ok = await ctrl.checkpoint(checkpointNote.trim() || 'Manual checkpoint')
      if (ok) {
        void qc.invalidateQueries({ queryKey: keys.versions(id!) })
        toast.success('Version snapshot saved')
        setCheckpointNote('')
        setCheckpointOpen(false)
      }
    } finally {
      setCheckpointSaving(false)
    }
  }

  const flushBeforeExport = useCallback(async () => {
    if (!isNew && controllerRef.current) {
      controllerRef.current.update(currentPayload)
      await controllerRef.current.flush()
    }
  }, [isNew, currentPayload])

  const importPersonalFromProfile = () => {
    const p = profileQuery.data
    if (!p) { toast.error('Profile not loaded yet.'); return }
    setContent((prev) => ({
      ...prev,
      personal: {
        fullName: p.fullName || prev.personal.fullName,
        title: p.professionalTitle || prev.personal.title,
        email: p.email || prev.personal.email,
        phone: p.phone || prev.personal.phone,
        location: p.location || prev.personal.location,
        linkedin: p.linkedinUrl || prev.personal.linkedin,
        github: p.githubUrl || prev.personal.github,
        portfolio: p.portfolioUrl || prev.personal.portfolio,
        website: p.websiteUrl || prev.personal.website,
      },
    }))
    toast.success('Imported personal info from your profile')
  }

  const importSummaryFromProfile = () => {
    const s = profileQuery.data?.professionalSummary
    if (!s) { toast.error('Your profile has no summary yet.'); return }
    setContent((prev) => ({ ...prev, summary: s }))
    toast.success('Imported summary from your profile')
  }

  const importListFromProfile = <K extends keyof Omit<ResumeContent, 'personal' | 'summary'>>(
    resumeKey: K,
    profileItems: ResumeContent[K],
    label: string,
  ) => {
    if (!profileItems.length) { toast.error(`No saved ${label} in your profile.`); return }
    const copies = profileItems.map((it) => ({ ...it, id: newId() })) as ResumeContent[K]
    setContent((prev) => ({ ...prev, [resumeKey]: [...prev[resumeKey], ...copies] }))
    toast.success(`Imported ${copies.length} ${label} item(s)`)
  }

  const updateList = <K extends keyof Omit<ResumeContent, 'personal' | 'summary'>>(
    key: K,
    updater: (list: ResumeContent[K]) => ResumeContent[K],
  ) => setContent((prev) => ({ ...prev, [key]: updater(prev[key]) }))

  if (!isNew && resumeQuery.isLoading) return <Spinner label="Loading resume editor" />
  if (!isNew && resumeQuery.isError) {
    return (
      <ErrorState
        message={errorMessage(resumeQuery.error, 'Could not load this resume.')}
        onRetry={() => void resumeQuery.refetch()}
      />
    )
  }

  const completeness = computeCompleteness(content)
  const profileItems = itemsQuery.data

  return (
    <div className="space-y-4">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 shadow-soft">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Input
            aria-label="Resume title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="max-w-xs font-semibold"
            placeholder="Resume title"
          />
          {!isNew && (
            <div className="hidden items-center gap-1.5 text-xs sm:flex" role="status" aria-live="polite">
              {saveStatus === 'saving' && <><Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /><span>Saving…</span></>}
              {saveStatus === 'saved' && <><CheckCircle2 className="h-3.5 w-3.5 text-success" /><span className="text-muted-foreground">All changes saved</span></>}
              {saveStatus === 'unsaved' && <><Cloud className="h-3.5 w-3.5 text-warning" /><span className="text-warning">Unsaved changes</span></>}
              {saveStatus === 'error' && (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-destructive" />
                  <span className="text-destructive">Save failed.</span>
                  <Button size="sm" variant="link" onClick={() => void controllerRef.current?.retry()}>Retry</Button>
                </>
              )}
              {saveStatus === 'conflict' && (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                  <span className="text-destructive">{saveError}</span>
                  <Button size="sm" variant="link" onClick={() => void resumeQuery.refetch()}>Reload</Button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isNew ? (
            <Button size="sm" loading={creating} onClick={() => void createNewResume()}>
              <Save className="h-3.5 w-3.5" /> Save Resume
            </Button>
          ) : (
            <>
              {!autosaveEnabled && (
                <Button size="sm" variant="outline" onClick={() => void handleManualSave()}>
                  <Save className="h-3.5 w-3.5" /> Save
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setCheckpointOpen(true)}>
                <BookmarkPlus className="h-3.5 w-3.5" /> Save Checkpoint
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to={`/resumes/${id}/versions`}><History className="h-3.5 w-3.5" /> History</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to={`/ats-checker?resumeId=${id}`}><ScanSearch className="h-3.5 w-3.5" /> ATS Check</Link>
              </Button>
            </>
          )}
          <Button size="sm" onClick={() => setExportOpen(true)}>
            <Download className="h-3.5 w-3.5" /> Export PDF
          </Button>
        </div>
      </div>

      {/* Local draft recovery banner */}
      {recoverableDraft && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <span>We found unsaved local edits from {new Date(recoverableDraft.savedAt).toLocaleString()}. Restore them?</span>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                const p = recoverableDraft.payload
                setTitle(p.title); setTargetPosition(p.targetPosition); setTargetCompany(p.targetCompany)
                setLanguage(p.language); setStatus(p.status); setContent(cloneContent(p.content)); setSettings({ ...p.settings })
                setRecoverableDraft(null)
                toast.success('Local draft restored')
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Restore draft
            </Button>
            <Button
              size="sm" variant="outline"
              onClick={() => { if (id) window.localStorage.removeItem(draftKeyFor(id)); setRecoverableDraft(null) }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {/* Stepper */}
      <nav aria-label="Resume steps" className="flex flex-wrap gap-1.5">
        {STEPS.map((label, i) => (
          <Button
            key={label}
            size="sm"
            variant={step === i ? 'default' : 'outline'}
            onClick={() => setStep(i)}
            aria-current={step === i ? 'step' : undefined}
          >
            {i + 1}. {label}
          </Button>
        ))}
      </nav>

      {/* Mobile editor/preview toggle */}
      <div className="flex gap-2 lg:hidden">
        <Button size="sm" className="flex-1" variant={mobileView === 'edit' ? 'default' : 'outline'} onClick={() => setMobileView('edit')}>
          Edit Content
        </Button>
        <Button size="sm" className="flex-1" variant={mobileView === 'preview' ? 'default' : 'outline'} onClick={() => setMobileView('preview')}>
          <Eye className="h-3.5 w-3.5" /> Live Preview
        </Button>
      </div>

      {/* Main split workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Step form */}
        <div className={`space-y-4 lg:col-span-6 ${mobileView === 'preview' ? 'hidden lg:block' : ''}`}>
          <Card>
            <CardContent className="space-y-5 p-5">
              {/* Step 1: Template & metadata */}
              {step === 0 && (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Target position" htmlFor="target-pos">
                      <Input id="target-pos" value={targetPosition} onChange={(e) => setTargetPosition(e.target.value)} placeholder="Frontend Developer" />
                    </Field>
                    <Field label="Target company (optional)" htmlFor="target-co">
                      <Input id="target-co" value={targetCompany} onChange={(e) => setTargetCompany(e.target.value)} placeholder="Acme Corp" />
                    </Field>
                    <Field label="Document language" htmlFor="doc-lang">
                      <Select id="doc-lang" value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'id')}>
                        <option value="en">English</option>
                        <option value="id">Bahasa Indonesia</option>
                      </Select>
                    </Field>
                    <Field label="Status" htmlFor="doc-status">
                      <Select id="doc-status" value={status} onChange={(e) => setStatus(e.target.value as ResumeStatus)}>
                        <option value="draft">Draft</option>
                        <option value="completed">Completed</option>
                        <option value="archived">Archived</option>
                      </Select>
                    </Field>
                    <Field label={`Font scale (${Math.round(settings.fontScale * 100)}%)`} htmlFor="font-scale">
                      <input
                        id="font-scale" type="range" min={0.9} max={1.1} step={0.05}
                        value={settings.fontScale}
                        onChange={(e) => setSettings((s) => ({ ...s, fontScale: Number(e.target.value) }))}
                        className="mt-2 w-full accent-[var(--primary)]"
                      />
                    </Field>
                    <Field label="Heading accent (Simple Corporate)" htmlFor="accent-color">
                      <input
                        id="accent-color" type="color" value={settings.accentColor}
                        onChange={(e) => setSettings((s) => ({ ...s, accentColor: e.target.value }))}
                        className="h-10 w-16 cursor-pointer rounded border border-input bg-card p-1"
                      />
                    </Field>
                  </div>

                  <div>
                    <h2 className="mb-2 text-sm font-semibold">Choose an ATS-friendly template</h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {TEMPLATES.map((t) => {
                        const selected = settings.templateSlug === t.slug
                        return (
                          <button
                            key={t.slug}
                            type="button"
                            onClick={() => setSettings((s) => ({ ...s, templateSlug: t.slug }))}
                            className={`flex flex-col rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                              selected ? 'border-primary bg-primary-soft/40 ring-1 ring-primary' : 'border-border bg-card hover:bg-muted/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold">{t.name}</span>
                              <Badge tone={t.ats === 'excellent' ? 'success' : 'primary'}>ATS: {t.ats}</Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Personal information */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold">Personal Information</h2>
                      <p className="text-xs text-muted-foreground">Edits here apply only to this resume and will not overwrite your master profile.</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={importPersonalFromProfile}>
                      <Import className="h-3.5 w-3.5" /> Import from Profile
                    </Button>
                  </div>
                  <PersonalFields
                    value={content.personal}
                    onChange={(personal) => setContent((c) => ({ ...c, personal }))}
                    prefix="res"
                  />
                </div>
              )}

              {/* Step 3: Summary */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Professional Summary</h2>
                    <Button size="sm" variant="outline" onClick={importSummaryFromProfile}>
                      <Import className="h-3.5 w-3.5" /> Import from Profile
                    </Button>
                  </div>
                  <SummaryField
                    id="resume-summary"
                    value={content.summary}
                    onChange={(summary) => setContent((c) => ({ ...c, summary }))}
                  />
                </div>
              )}

              {/* Step 4: Experience */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Work Experience</h2>
                    <div className="flex flex-wrap gap-2">
                      {profileItems && (
                        <Button size="sm" variant="outline" onClick={() => importListFromProfile('experience', profileItems.experience, 'experience')}>
                          <Import className="h-3.5 w-3.5" /> Import from Profile ({profileItems.experience.length})
                        </Button>
                      )}
                      <AddItemButton label="Add experience" onClick={() => updateList('experience', (l) => [...l, sectionFactories.experience()])} />
                    </div>
                  </div>
                  {content.experience.length === 0 ? (
                    <p className="rounded-md border border-dashed border-input p-6 text-center text-sm text-muted-foreground">
                      No work experience added yet. Import from your profile or add a custom entry.
                    </p>
                  ) : (
                    content.experience.map((item, idx) => (
                      <ItemShell
                        key={item.id}
                        title={[item.title, item.company].filter(Boolean).join(' at ')}
                        index={idx}
                        total={content.experience.length}
                        onMove={(d) => updateList('experience', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('experience', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <ExperienceForm
                          value={item}
                          onChange={(next) => updateList('experience', (l) => l.map((x, i) => (i === idx ? next : x)))}
                        />
                      </ItemShell>
                    ))
                  )}
                </div>
              )}

              {/* Step 5: Education */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Education</h2>
                    <div className="flex flex-wrap gap-2">
                      {profileItems && (
                        <Button size="sm" variant="outline" onClick={() => importListFromProfile('education', profileItems.education, 'education')}>
                          <Import className="h-3.5 w-3.5" /> Import from Profile ({profileItems.education.length})
                        </Button>
                      )}
                      <AddItemButton label="Add education" onClick={() => updateList('education', (l) => [...l, sectionFactories.education()])} />
                    </div>
                  </div>
                  {content.education.map((item, idx) => (
                    <ItemShell
                      key={item.id}
                      title={[item.degree, item.institution].filter(Boolean).join(' — ')}
                      index={idx}
                      total={content.education.length}
                      onMove={(d) => updateList('education', (l) => moveItem(l, idx, idx + d))}
                      onDelete={() => updateList('education', (l) => l.filter((_, i) => i !== idx))}
                    >
                      <EducationForm
                        value={item}
                        onChange={(next) => updateList('education', (l) => l.map((x, i) => (i === idx ? next : x)))}
                      />
                    </ItemShell>
                  ))}
                </div>
              )}

              {/* Step 6: Skills */}
              {step === 5 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Skills</h2>
                    <div className="flex flex-wrap gap-2">
                      {profileItems && (
                        <Button size="sm" variant="outline" onClick={() => importListFromProfile('skills', profileItems.skill, 'skills')}>
                          <Import className="h-3.5 w-3.5" /> Import from Profile ({profileItems.skill.length})
                        </Button>
                      )}
                      <AddItemButton label="Add skill" onClick={() => updateList('skills', (l) => [...l, sectionFactories.skill()])} />
                    </div>
                  </div>
                  {groupSkills(content.skills).length > 0 && (
                    <div className="rounded-md bg-muted/60 p-3 text-xs">
                      <span className="font-medium">Grouped preview: </span>
                      {groupSkills(content.skills).map((g) => `${g.category} (${g.skills.length})`).join(' · ')}
                    </div>
                  )}
                  {content.skills.map((item, idx) => (
                    <ItemShell
                      key={item.id}
                      title={item.name ? `${item.name} (${item.category || 'General'})` : ''}
                      index={idx}
                      total={content.skills.length}
                      onMove={(d) => updateList('skills', (l) => moveItem(l, idx, idx + d))}
                      onDelete={() => updateList('skills', (l) => l.filter((_, i) => i !== idx))}
                    >
                      <SkillForm
                        value={item}
                        onChange={(next) => updateList('skills', (l) => l.map((x, i) => (i === idx ? next : x)))}
                      />
                    </ItemShell>
                  ))}
                </div>
              )}

              {/* Step 7: Projects */}
              {step === 6 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Projects</h2>
                    <div className="flex flex-wrap gap-2">
                      {profileItems && (
                        <Button size="sm" variant="outline" onClick={() => importListFromProfile('projects', profileItems.project, 'projects')}>
                          <Import className="h-3.5 w-3.5" /> Import from Profile ({profileItems.project.length})
                        </Button>
                      )}
                      <AddItemButton label="Add project" onClick={() => updateList('projects', (l) => [...l, sectionFactories.project()])} />
                    </div>
                  </div>
                  {content.projects.map((item, idx) => (
                    <ItemShell
                      key={item.id}
                      title={item.name}
                      index={idx}
                      total={content.projects.length}
                      onMove={(d) => updateList('projects', (l) => moveItem(l, idx, idx + d))}
                      onDelete={() => updateList('projects', (l) => l.filter((_, i) => i !== idx))}
                    >
                      <ProjectForm
                        value={item}
                        onChange={(next) => updateList('projects', (l) => l.map((x, i) => (i === idx ? next : x)))}
                      />
                    </ItemShell>
                  ))}
                </div>
              )}

              {/* Step 8: Additional information */}
              {step === 7 && (
                <div className="space-y-6">
                  {/* Certifications */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Certifications</h3>
                      <div className="flex gap-2">
                        {profileItems && profileItems.certification.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => importListFromProfile('certifications', profileItems.certification, 'certifications')}>
                            <Import className="h-3.5 w-3.5" /> Import
                          </Button>
                        )}
                        <AddItemButton label="Add" onClick={() => updateList('certifications', (l) => [...l, sectionFactories.certification()])} />
                      </div>
                    </div>
                    {content.certifications.map((item, idx) => (
                      <ItemShell key={item.id} title={item.name} index={idx} total={content.certifications.length}
                        onMove={(d) => updateList('certifications', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('certifications', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <CertificationForm value={item} onChange={(n) => updateList('certifications', (l) => l.map((x, i) => (i === idx ? n : x)))} />
                      </ItemShell>
                    ))}
                  </div>

                  {/* Languages */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Languages</h3>
                      <div className="flex gap-2">
                        {profileItems && profileItems.language.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => importListFromProfile('languages', profileItems.language, 'languages')}>
                            <Import className="h-3.5 w-3.5" /> Import
                          </Button>
                        )}
                        <AddItemButton label="Add" onClick={() => updateList('languages', (l) => [...l, sectionFactories.language()])} />
                      </div>
                    </div>
                    {content.languages.map((item, idx) => (
                      <ItemShell key={item.id} title={item.name} index={idx} total={content.languages.length}
                        onMove={(d) => updateList('languages', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('languages', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <LanguageForm value={item} onChange={(n) => updateList('languages', (l) => l.map((x, i) => (i === idx ? n : x)))} />
                      </ItemShell>
                    ))}
                  </div>

                  {/* Awards */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Awards</h3>
                      <div className="flex gap-2">
                        {profileItems && profileItems.award.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => importListFromProfile('awards', profileItems.award, 'awards')}>
                            <Import className="h-3.5 w-3.5" /> Import
                          </Button>
                        )}
                        <AddItemButton label="Add" onClick={() => updateList('awards', (l) => [...l, sectionFactories.award()])} />
                      </div>
                    </div>
                    {content.awards.map((item, idx) => (
                      <ItemShell key={item.id} title={item.title} index={idx} total={content.awards.length}
                        onMove={(d) => updateList('awards', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('awards', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <AwardForm value={item} onChange={(n) => updateList('awards', (l) => l.map((x, i) => (i === idx ? n : x)))} />
                      </ItemShell>
                    ))}
                  </div>

                  {/* Publications */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Publications</h3>
                      <div className="flex gap-2">
                        {profileItems && profileItems.publication.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => importListFromProfile('publications', profileItems.publication, 'publications')}>
                            <Import className="h-3.5 w-3.5" /> Import
                          </Button>
                        )}
                        <AddItemButton label="Add" onClick={() => updateList('publications', (l) => [...l, sectionFactories.publication()])} />
                      </div>
                    </div>
                    {content.publications.map((item, idx) => (
                      <ItemShell key={item.id} title={item.title} index={idx} total={content.publications.length}
                        onMove={(d) => updateList('publications', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('publications', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <PublicationForm value={item} onChange={(n) => updateList('publications', (l) => l.map((x, i) => (i === idx ? n : x)))} />
                      </ItemShell>
                    ))}
                  </div>

                  {/* Volunteer */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Volunteer Experience</h3>
                      <div className="flex gap-2">
                        {profileItems && profileItems.volunteer.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => importListFromProfile('volunteer', profileItems.volunteer, 'volunteer')}>
                            <Import className="h-3.5 w-3.5" /> Import
                          </Button>
                        )}
                        <AddItemButton label="Add" onClick={() => updateList('volunteer', (l) => [...l, sectionFactories.volunteer()])} />
                      </div>
                    </div>
                    {content.volunteer.map((item, idx) => (
                      <ItemShell key={item.id} title={item.role} index={idx} total={content.volunteer.length}
                        onMove={(d) => updateList('volunteer', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('volunteer', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <VolunteerForm value={item} onChange={(n) => updateList('volunteer', (l) => l.map((x, i) => (i === idx ? n : x)))} />
                      </ItemShell>
                    ))}
                  </div>

                  {/* Organizations */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Organizations</h3>
                      <div className="flex gap-2">
                        {profileItems && profileItems.organization.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => importListFromProfile('organizations', profileItems.organization, 'organizations')}>
                            <Import className="h-3.5 w-3.5" /> Import
                          </Button>
                        )}
                        <AddItemButton label="Add" onClick={() => updateList('organizations', (l) => [...l, sectionFactories.organization()])} />
                      </div>
                    </div>
                    {content.organizations.map((item, idx) => (
                      <ItemShell key={item.id} title={item.name} index={idx} total={content.organizations.length}
                        onMove={(d) => updateList('organizations', (l) => moveItem(l, idx, idx + d))}
                        onDelete={() => updateList('organizations', (l) => l.filter((_, i) => i !== idx))}
                      >
                        <OrganizationForm value={item} onChange={(n) => updateList('organizations', (l) => l.map((x, i) => (i === idx ? n : x)))} />
                      </ItemShell>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 9: Final review */}
              {step === 8 && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold">Final Review</h2>
                      <Badge tone={completeness.percent >= 80 ? 'success' : 'warning'}>{completeness.percent}% complete</Badge>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-muted">
                      <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${completeness.percent}%` }} />
                    </div>
                    {completeness.missing.length > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Optional improvements: {completeness.missing.join(', ')}.
                      </p>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {STEPS.slice(0, 8).map((label, i) => (
                      <Button key={label} variant="outline" size="sm" className="justify-between" onClick={() => setStep(i)}>
                        <span>{label}</span>
                        <span className="text-xs text-primary">Edit</span>
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                    <Button loading={creating} onClick={() => void handleManualSave()}>
                      <Save className="h-4 w-4" /> {isNew ? 'Save Resume' : 'Save Now'}
                    </Button>
                    {!isNew && (
                      <Button variant="outline" asChild>
                        <Link to={`/ats-checker?resumeId=${id}`}><ScanSearch className="h-4 w-4" /> Run ATS Analysis</Link>
                      </Button>
                    )}
                    <Button variant="secondary" onClick={() => setExportOpen(true)}>
                      <Download className="h-4 w-4" /> Export PDF
                    </Button>
                  </div>
                </div>
              )}

              {/* Step navigation footer */}
              <div className="flex items-center justify-between border-t border-border pt-4">
                <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Previous</Button>
                <span className="text-xs text-muted-foreground">Step {step + 1} of {STEPS.length}</span>
                {step < STEPS.length - 1 ? (
                  <Button onClick={() => setStep((s) => s + 1)}>Next: {STEPS[step + 1]}</Button>
                ) : (
                  <Button onClick={() => setExportOpen(true)}>Export PDF</Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Live A4 Preview */}
        <div className={`lg:col-span-6 ${mobileView === 'edit' ? 'hidden lg:block' : ''}`}>
          <div className="lg:sticky lg:top-4">
            <ResumePreview
              content={content}
              settings={settings}
              language={language}
              className="h-[78vh] min-h-[520px]"
            />
          </div>
        </div>
      </div>

      {/* Save Checkpoint Dialog */}
      <Dialog open={checkpointOpen} onOpenChange={setCheckpointOpen}>
        <DialogContent>
          <DialogTitle>Save version checkpoint</DialogTitle>
          <DialogDescription>
            Creates a permanent snapshot in version history. Duplicate snapshots for unchanged content are skipped automatically.
          </DialogDescription>
          <form onSubmit={(e) => void handleSaveCheckpoint(e)} className="mt-4 space-y-4">
            <Field label="Change description" htmlFor="checkpoint-note">
              <Input
                id="checkpoint-note"
                value={checkpointNote}
                onChange={(e) => setCheckpointNote(e.target.value)}
                placeholder="e.g. Tailored for Senior Frontend role"
                autoFocus
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCheckpointOpen(false)}>Cancel</Button>
              <Button type="submit" loading={checkpointSaving}>Save checkpoint</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        title={title}
        content={content}
        settings={settings}
        language={language}
        onBeforeExport={flushBeforeExport}
      />
    </div>
  )
}
