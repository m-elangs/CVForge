import { supabase } from '@/lib/supabase'
import { toAppError } from '@/lib/errors'
import type { Profile, ProfileSection, SectionMap, UserSettings, ResumeTemplate } from '@/types/resume'
import {
  toItem, toProfile, toProfileRow, toSettings, toTemplate,
  type ProfileItemRow, type ProfileRow, type SettingsRow, type TemplateRow,
} from './mappers'

export async function getProfile(): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('*').maybeSingle()
  if (error) throw toAppError(error)
  if (!data) throw toAppError('Profile not found')
  return toProfile(data as ProfileRow)
}

export async function updateProfile(patch: Partial<Omit<Profile, 'id'>>): Promise<Profile> {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw toAppError('Not authenticated')
  const { data, error } = await supabase.from('profiles').update(toProfileRow(patch)).eq('id', uid).select('*').single()
  if (error) throw toAppError(error)
  return toProfile(data as ProfileRow)
}

export async function listItems<S extends ProfileSection>(section: S): Promise<SectionMap[S][]> {
  const { data, error } = await supabase
    .from('profile_items').select('id, section, position, data').eq('section', section)
    .order('position', { ascending: true }).order('created_at', { ascending: true })
  if (error) throw toAppError(error)
  return (data as ProfileItemRow[]).map((r) => toItem(section, r))
}

export async function listAllItems(): Promise<{ [S in ProfileSection]: SectionMap[S][] }> {
  const { data, error } = await supabase
    .from('profile_items').select('id, section, position, data')
    .order('position', { ascending: true }).order('created_at', { ascending: true })
  if (error) throw toAppError(error)
  const out = {
    experience: [], education: [], skill: [], project: [], language: [], certification: [],
    award: [], publication: [], volunteer: [], organization: [], course: [], achievement: [],
  } as { [S in ProfileSection]: SectionMap[S][] }
  for (const row of data as ProfileItemRow[]) {
    ;(out[row.section] as unknown[]).push(toItem(row.section, row))
  }
  return out
}

const stripId = <T extends { id: string }>(item: T): Omit<T, 'id'> => {
  const { id, ...rest } = item
  void id
  return rest
}

export async function createItem<S extends ProfileSection>(
  section: S, item: SectionMap[S], position: number,
): Promise<SectionMap[S]> {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw toAppError('Not authenticated')
  const { data, error } = await supabase
    .from('profile_items').insert({ user_id: uid, section, position, data: stripId(item) })
    .select('id, section, position, data').single()
  if (error) throw toAppError(error)
  return toItem(section, data as ProfileItemRow)
}

export async function updateItem<S extends ProfileSection>(section: S, item: SectionMap[S]): Promise<SectionMap[S]> {
  const { data, error } = await supabase
    .from('profile_items').update({ data: stripId(item) }).eq('id', item.id).eq('section', section)
    .select('id, section, position, data').single()
  if (error) throw toAppError(error)
  return toItem(section, data as ProfileItemRow)
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('profile_items').delete().eq('id', id)
  if (error) throw toAppError(error)
}

export async function reorderItems(orderedIds: string[]): Promise<void> {
  const results = await Promise.all(
    orderedIds.map((id, position) => supabase.from('profile_items').update({ position }).eq('id', id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw toAppError(failed.error)
}

export async function listTemplates(): Promise<ResumeTemplate[]> {
  const { data, error } = await supabase
    .from('resume_templates').select('id, name, slug, description, category, configuration')
    .eq('is_active', true).order('created_at', { ascending: true })
  if (error) throw toAppError(error)
  return (data as TemplateRow[]).map(toTemplate)
}

export async function getSettings(): Promise<UserSettings> {
  const { data, error } = await supabase.from('user_settings').select('theme, language, default_template, autosave_enabled').maybeSingle()
  if (error) throw toAppError(error)
  if (!data) {
    // Self-heal for accounts created before the trigger existed.
    const { data: auth } = await supabase.auth.getUser()
    const { data: created, error: e2 } = await supabase
      .from('user_settings').insert({ user_id: auth.user?.id }).select('theme, language, default_template, autosave_enabled').single()
    if (e2) throw toAppError(e2)
    return toSettings(created as SettingsRow)
  }
  return toSettings(data as SettingsRow)
}

export async function updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw toAppError('Not authenticated')
  const row: Partial<SettingsRow> = {}
  if (patch.theme) row.theme = patch.theme
  if (patch.language) row.language = patch.language
  if (patch.defaultTemplate) row.default_template = patch.defaultTemplate
  if (patch.autosaveEnabled !== undefined) row.autosave_enabled = patch.autosaveEnabled
  const { data, error } = await supabase
    .from('user_settings').update(row).eq('user_id', uid)
    .select('theme, language, default_template, autosave_enabled').single()
  if (error) throw toAppError(error)
  return toSettings(data as SettingsRow)
}
