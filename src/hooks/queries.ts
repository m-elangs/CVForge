import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/errors'
import * as resumes from '@/services/resumes'
import * as profile from '@/services/profile'
import * as ats from '@/services/ats'
import type { ProfileSection, Profile, UserSettings } from '@/types/resume'

export const keys = {
  resumes: ['resumes'] as const,
  resumeList: (q: resumes.ResumeQuery) => ['resumes', 'list', q] as const,
  resume: (id: string) => ['resumes', 'detail', id] as const,
  stats: ['resumes', 'stats'] as const,
  versions: (id: string) => ['versions', id] as const,
  reports: (id: string) => ['reports', id] as const,
  profile: ['profile'] as const,
  items: ['profile', 'items'] as const,
  templates: ['templates'] as const,
  settings: ['settings'] as const,
}

export const useResumeList = (q: resumes.ResumeQuery) =>
  useQuery({ queryKey: keys.resumeList(q), queryFn: () => resumes.listResumes(q), placeholderData: keepPreviousData })

export const useResumeStats = () => useQuery({ queryKey: keys.stats, queryFn: resumes.getResumeStats })

export const useResume = (id: string | undefined) =>
  useQuery({ queryKey: keys.resume(id ?? ''), queryFn: () => resumes.getResume(id as string), enabled: !!id, staleTime: 0, gcTime: 0 })

export const useVersions = (id: string | undefined) =>
  useQuery({ queryKey: keys.versions(id ?? ''), queryFn: () => resumes.listVersions(id as string), enabled: !!id })

export const useReports = (id: string | undefined) =>
  useQuery({ queryKey: keys.reports(id ?? ''), queryFn: () => ats.listReports(id as string), enabled: !!id })

export const useProfile = () => useQuery({ queryKey: keys.profile, queryFn: profile.getProfile })
export const useProfileItems = () => useQuery({ queryKey: keys.items, queryFn: profile.listAllItems })
export const useTemplatesQuery = () => useQuery({ queryKey: keys.templates, queryFn: profile.listTemplates, staleTime: 10 * 60_000 })
export const useSettings = () => useQuery({ queryKey: keys.settings, queryFn: profile.getSettings })

/** Generic mutation wrapper with consistent success / error toasts and cache invalidation. */
function useAction<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  opts: { success?: string | ((r: TResult) => string); invalidate?: readonly (readonly unknown[])[]; errorFallback?: string },
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      for (const k of opts.invalidate ?? []) void qc.invalidateQueries({ queryKey: k })
      if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(r) : opts.success)
    },
    onError: (e) => toast.error(errorMessage(e, opts.errorFallback)),
  })
}

export const useDuplicateResume = () =>
  useAction(resumes.duplicateResume, { success: 'Resume duplicated', invalidate: [keys.resumes] })
export const useRenameResume = () =>
  useAction(({ id, title }: { id: string; title: string }) => resumes.renameResume(id, title), {
    success: 'Resume renamed', invalidate: [keys.resumes],
  })
export const useDeleteResume = () =>
  useAction(resumes.deleteResume, { success: 'Resume deleted', invalidate: [keys.resumes] })
export const useSetStatus = () =>
  useAction(({ id, status }: { id: string; status: 'draft' | 'completed' | 'archived' }) => resumes.setResumeStatus(id, status), {
    success: 'Resume updated', invalidate: [keys.resumes],
  })
export const useSetDefault = () =>
  useAction(resumes.setDefaultResume, { success: 'Default resume updated', invalidate: [keys.resumes] })
export const useRestoreVersion = () =>
  useAction(({ resumeId, versionId }: { resumeId: string; versionId: string }) => resumes.restoreVersion(resumeId, versionId), {
    success: (r) => `Version restored — saved as a new version (revision ${r.revision}).`,
    invalidate: [keys.resumes, ['versions']],
  })

export const useUpdateProfile = () =>
  useAction((patch: Partial<Omit<Profile, 'id'>>) => profile.updateProfile(patch), {
    success: 'Profile saved', invalidate: [keys.profile],
  })

export const useCreateItem = <S extends ProfileSection>() =>
  useAction(
    ({ section, item, position }: { section: S; item: Parameters<typeof profile.createItem<S>>[1]; position: number }) =>
      profile.createItem(section, item, position),
    { success: 'Saved', invalidate: [keys.items] },
  )
export const useUpdateItem = <S extends ProfileSection>() =>
  useAction(
    ({ section, item }: { section: S; item: Parameters<typeof profile.updateItem<S>>[1] }) => profile.updateItem(section, item),
    { success: 'Saved', invalidate: [keys.items] },
  )
export const useDeleteItem = () => useAction(profile.deleteItem, { success: 'Deleted', invalidate: [keys.items] })
export const useReorderItems = () => useAction(profile.reorderItems, { invalidate: [keys.items] })

export const useUpdateSettings = () =>
  useAction((patch: Partial<UserSettings>) => profile.updateSettings(patch), {
    success: 'Preferences saved', invalidate: [keys.settings],
  })

export const useSaveReport = () =>
  useAction(
    ({ resumeId, result, ctx }: { resumeId: string; result: Parameters<typeof ats.saveReport>[1]; ctx: Parameters<typeof ats.saveReport>[2] }) =>
      ats.saveReport(resumeId, result, ctx),
    { success: 'ATS report saved', invalidate: [['reports']] },
  )
export const useDeleteReport = () => useAction(ats.deleteReport, { success: 'Report deleted', invalidate: [['reports']] })
