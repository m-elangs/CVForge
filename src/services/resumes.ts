import { supabase } from '@/lib/supabase'
import { toAppError } from '@/lib/errors'
import type { Resume, ResumeContent, ResumeSettings, ResumeStatus, ResumeVersion } from '@/types/resume'
import { toResume, toVersion, type ResumeRow, type VersionRow } from './mappers'
import type { SavePayload } from '@/features/resumes/autosave'

export type ResumeSort = 'updated_desc' | 'updated_asc' | 'title_asc'
export interface ResumeQuery {
  search?: string
  status?: ResumeStatus | 'all'
  sort?: ResumeSort
  limit?: number
  offset?: number
}

const escapeLike = (s: string) => s.replace(/[\\%_,()]/g, (m) => `\\${m}`)

export async function listResumes(q: ResumeQuery = {}): Promise<{ items: Resume[]; total: number }> {
  const limit = Math.min(q.limit ?? 24, 100)
  const offset = q.offset ?? 0
  let query = supabase.from('resumes').select('*', { count: 'exact' })
  if (q.status && q.status !== 'all') query = query.eq('status', q.status)
  else if (!q.status) query = query.neq('status', 'archived')
  const term = q.search?.trim()
  if (term) {
    const s = escapeLike(term)
    query = query.or(`title.ilike.%${s}%,target_position.ilike.%${s}%,target_company.ilike.%${s}%`)
  }
  switch (q.sort ?? 'updated_desc') {
    case 'updated_asc': query = query.order('updated_at', { ascending: true }); break
    case 'title_asc': query = query.order('title', { ascending: true }); break
    default: query = query.order('updated_at', { ascending: false })
  }
  const { data, error, count } = await query.range(offset, offset + limit - 1)
  if (error) throw toAppError(error)
  return { items: (data as ResumeRow[]).map(toResume), total: count ?? 0 }
}

export interface ResumeStats { total: number; completed: number; draft: number; archived: number; lastEdited: string | null }

export async function getResumeStats(): Promise<ResumeStats> {
  const { data, error } = await supabase.from('resumes').select('status, updated_at')
  if (error) throw toAppError(error)
  const rows = data as { status: ResumeStatus; updated_at: string }[]
  const active = rows.filter((r) => r.status !== 'archived')
  return {
    total: active.length,
    completed: rows.filter((r) => r.status === 'completed').length,
    draft: rows.filter((r) => r.status === 'draft').length,
    archived: rows.filter((r) => r.status === 'archived').length,
    lastEdited: rows.reduce<string | null>((m, r) => (m === null || r.updated_at > m ? r.updated_at : m), null),
  }
}

export async function getResume(id: string): Promise<Resume> {
  const { data, error } = await supabase.from('resumes').select('*').eq('id', id).maybeSingle()
  if (error) throw toAppError(error)
  if (!data) throw toAppError({ code: 'P0002', message: 'resume_not_found' })
  return toResume(data as ResumeRow)
}

export interface CreateResumeInput {
  title: string
  targetPosition?: string
  targetCompany?: string
  templateId: string | null
  language?: 'en' | 'id'
  content: ResumeContent
  settings: ResumeSettings
}

export async function createResume(input: CreateResumeInput): Promise<Resume> {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw toAppError('Not authenticated')
  const { data, error } = await supabase
    .from('resumes')
    .insert({
      user_id: uid, title: input.title, target_position: input.targetPosition ?? '',
      target_company: input.targetCompany ?? '', template_id: input.templateId, language: input.language ?? 'en',
      content: input.content, settings: input.settings,
    })
    .select('*').single()
  if (error) throw toAppError(error)
  return toResume(data as ResumeRow)
}

/** Optimistic-concurrency save; rejects with a `conflict` AppError when the revision is stale. */
export async function saveResume(
  id: string, expectedRevision: number, p: SavePayload, opts: { snapshot: boolean; description: string },
): Promise<Resume> {
  const { data, error } = await supabase.rpc('save_resume', {
    p_id: id, p_expected_revision: expectedRevision, p_title: p.title, p_target_position: p.targetPosition,
    p_target_company: p.targetCompany, p_template_id: p.templateId, p_language: p.language,
    p_content: p.content, p_settings: p.settings, p_status: p.status,
    p_snapshot: opts.snapshot, p_description: opts.description,
  })
  if (error) throw error // raw error preserved so the autosave classifier can read the SQLSTATE
  return toResume(data as ResumeRow)
}

export async function duplicateResume(id: string): Promise<Resume> {
  const { data, error } = await supabase.rpc('duplicate_resume', { p_id: id })
  if (error) throw toAppError(error)
  return toResume(data as ResumeRow)
}

export async function renameResume(id: string, title: string): Promise<void> {
  const { error } = await supabase.from('resumes').update({ title }).eq('id', id)
  if (error) throw toAppError(error)
}

export async function setResumeStatus(id: string, status: ResumeStatus): Promise<void> {
  const patch: { status: ResumeStatus; is_default?: boolean } = { status }
  if (status === 'archived') patch.is_default = false
  const { error } = await supabase.from('resumes').update(patch).eq('id', id)
  if (error) throw toAppError(error)
}

export async function setDefaultResume(id: string): Promise<void> {
  const { error } = await supabase.rpc('set_default_resume', { p_id: id })
  if (error) throw toAppError(error)
}

export async function deleteResume(id: string): Promise<void> {
  const { error } = await supabase.from('resumes').delete().eq('id', id)
  if (error) throw toAppError(error)
}

export async function listVersions(resumeId: string): Promise<ResumeVersion[]> {
  const { data, error } = await supabase
    .from('resume_versions').select('id, resume_id, version_number, content, settings, change_description, created_at')
    .eq('resume_id', resumeId).order('version_number', { ascending: false }).limit(200)
  if (error) throw toAppError(error)
  return (data as VersionRow[]).map(toVersion)
}

export async function restoreVersion(resumeId: string, versionId: string): Promise<Resume> {
  const { data, error } = await supabase.rpc('restore_resume_version', { p_resume_id: resumeId, p_version_id: versionId })
  if (error) throw toAppError(error)
  return toResume(data as ResumeRow)
}
