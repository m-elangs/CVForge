import { supabase } from '@/lib/supabase'
import { toAppError } from '@/lib/errors'
import type { RegisterInput } from '@/lib/validations/auth'

const origin = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`

export async function signUp(input: Pick<RegisterInput, 'email' | 'password' | 'fullName'>): Promise<{ needsVerification: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { full_name: input.fullName.trim() },
      emailRedirectTo: `${origin()}/dashboard`,
    },
  })
  if (error) throw toAppError(error)
  // Supabase returns a user with no identities when the email is already registered (anti-enumeration).
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    throw toAppError({ message: 'User already registered' })
  }
  return { needsVerification: !data.session }
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw toAppError(error)
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw toAppError(error)
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${origin()}/reset-password` })
  // Never reveal whether the address exists; only surface rate limits / outages.
  if (error && /rate|too many/i.test(error.message)) throw toAppError(error)
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw toAppError(error)
}

export async function updateEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${origin()}/settings` })
  if (error) throw toAppError(error)
}

export async function updateFullName(fullName: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ data: { full_name: fullName.trim() } })
  if (error) throw toAppError(error)
}

/** Verifies the current password by re-authenticating before sensitive changes. */
export async function reauthenticate(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw toAppError({ message: 'Invalid login credentials' })
}

/** Deletes the auth user; foreign-key cascades remove every owned row. */
export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw toAppError(error)
  await supabase.auth.signOut({ scope: 'local' })
}

export async function exportMyData(): Promise<Record<string, unknown>> {
  const [profile, items, resumes, versions, reports, settings] = await Promise.all([
    supabase.from('profiles').select('*'),
    supabase.from('profile_items').select('*'),
    supabase.from('resumes').select('*'),
    supabase.from('resume_versions').select('*'),
    supabase.from('ats_reports').select('*'),
    supabase.from('user_settings').select('*'),
  ])
  for (const r of [profile, items, resumes, versions, reports, settings]) if (r.error) throw toAppError(r.error)
  return {
    exportedAt: new Date().toISOString(),
    profile: profile.data, profileItems: items.data, resumes: resumes.data,
    resumeVersions: versions.data, atsReports: reports.data, settings: settings.data,
  }
}
