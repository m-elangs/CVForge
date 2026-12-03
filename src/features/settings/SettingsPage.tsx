import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Save, ShieldAlert, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox, Input, Select } from '@/components/ui/input'
import { ConfirmDialog, ErrorState, Field, PageHeader, Spinner } from '@/components/common/common'
import { TEMPLATES } from '@/features/templates/catalog'
import { useProfile, useSettings, useUpdateProfile, useUpdateSettings } from '@/hooks/queries'
import { useAuthStore } from '@/stores/auth'
import { applyTheme, useUiStore, type Theme } from '@/stores/ui'
import * as authService from '@/services/auth'
import { accountNameSchema, changeEmailSchema, resetPasswordSchema } from '@/lib/validations/auth'
import { errorMessage } from '@/lib/errors'

export function SettingsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const markLogout = useAuthStore((s) => s.markLoggedOutIntentionally)
  const setUiTheme = useUiStore((s) => s.setTheme)

  const profileQuery = useProfile()
  const settingsQuery = useSettings()
  const updateProfile = useUpdateProfile()
  const updateSettings = useUpdateSettings()

  const [fullName, setFullName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [theme, setTheme] = useState<Theme>('system')
  const [language, setLanguage] = useState<'en' | 'id'>('en')
  const [defaultTemplate, setDefaultTemplate] = useState('classic-professional')
  const [autosaveEnabled, setAutosaveEnabled] = useState(true)

  const [busyAuth, setBusyAuth] = useState(false)
  const [exportingData, setExportingData] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (profileQuery.data) setFullName(profileQuery.data.fullName)
    if (user?.email) setNewEmail(user.email)
  }, [profileQuery.data, user?.email])

  useEffect(() => {
    if (!settingsQuery.data) return
    setTheme(settingsQuery.data.theme)
    setLanguage(settingsQuery.data.language)
    setDefaultTemplate(settingsQuery.data.defaultTemplate)
    setAutosaveEnabled(settingsQuery.data.autosaveEnabled)
  }, [settingsQuery.data])

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = accountNameSchema.safeParse({ fullName })
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? 'Invalid name'); return }
    setBusyAuth(true)
    try {
      await authService.updateFullName(parsed.data.fullName)
      await updateProfile.mutateAsync({ fullName: parsed.data.fullName })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusyAuth(false)
    }
  }

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = changeEmailSchema.safeParse({ email: newEmail })
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? 'Invalid email'); return }
    setBusyAuth(true)
    try {
      await authService.updateEmail(parsed.data.email)
      toast.success('Confirmation link sent to your new email address.')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusyAuth(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = resetPasswordSchema.safeParse({ password: newPassword, confirmPassword })
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? 'Invalid password'); return }
    if (!user?.email) return
    setBusyAuth(true)
    try {
      if (currentPassword) {
        await authService.reauthenticate(user.email, currentPassword)
      }
      await authService.updatePassword(parsed.data.password)
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
      toast.success('Password updated successfully.')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusyAuth(false)
    }
  }

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault()
    setUiTheme(theme)
    applyTheme(theme)
    await updateSettings.mutateAsync({ theme, language, defaultTemplate, autosaveEnabled })
  }

  const handleExportPersonalData = async () => {
    setExportingData(true)
    try {
      const data = await authService.exportMyData()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `CVForge_Export_${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      toast.success('Personal data exported')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setExportingData(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim() !== 'DELETE') {
      toast.error('Please type DELETE to confirm account deletion.')
      return
    }
    setDeleting(true)
    try {
      markLogout()
      await authService.deleteAccount()
      toast.success('Your account and all associated data have been permanently deleted.')
      navigate('/', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  if (profileQuery.isLoading || settingsQuery.isLoading) return <Spinner label="Loading settings" />
  if (profileQuery.isError || settingsQuery.isError) {
    return (
      <ErrorState
        message="Could not load your settings."
        onRetry={() => { void profileQuery.refetch(); void settingsQuery.refetch() }}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Account"
        description="Manage your account security, application preferences, and personal data privacy."
      />

      {/* Profile & Account */}
      <Card>
        <CardContent className="space-y-6 p-6">
          <h2 className="text-base font-semibold">Account Details</h2>

          <form onSubmit={(e) => void handleSaveName(e)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Full name" htmlFor="set-name" className="flex-1">
              <Input id="set-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Button type="submit" loading={busyAuth || updateProfile.isPending}>
              <Save className="h-4 w-4" /> Update name
            </Button>
          </form>

          <form onSubmit={(e) => void handleChangeEmail(e)} className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-end">
            <Field label="Email address" htmlFor="set-email" hint="Supabase will send a verification link to confirm the new address." className="flex-1">
              <Input id="set-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </Field>
            <Button type="submit" variant="outline" loading={busyAuth}>Update email</Button>
          </form>

          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3 border-t border-border pt-5">
            <h3 className="text-sm font-semibold">Change password</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Current password" htmlFor="set-cur-pw">
                <Input id="set-cur-pw" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
              </Field>
              <Field label="New password" htmlFor="set-new-pw">
                <Input id="set-new-pw" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
              </Field>
              <Field label="Confirm new password" htmlFor="set-cnf-pw">
                <Input id="set-cnf-pw" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="outline" loading={busyAuth}>Change password</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Application Preferences */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-base font-semibold">Application Preferences</h2>
          <form onSubmit={(e) => void handleSavePreferences(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Appearance" htmlFor="pref-theme">
                <Select id="pref-theme" value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                  <option value="system">System default</option>
                  <option value="light">Light mode</option>
                  <option value="dark">Dark mode</option>
                </Select>
              </Field>
              <Field label="Default resume language" htmlFor="pref-lang">
                <Select id="pref-lang" value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'id')}>
                  <option value="en">English</option>
                  <option value="id">Bahasa Indonesia</option>
                </Select>
              </Field>
              <Field label="Default template" htmlFor="pref-tmpl">
                <Select id="pref-tmpl" value={defaultTemplate} onChange={(e) => setDefaultTemplate(e.target.value)}>
                  {TEMPLATES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                </Select>
              </Field>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={autosaveEnabled} onChange={(e) => setAutosaveEnabled(e.target.checked)} />
              <span>Enable automatic saving while editing resumes</span>
            </label>

            <div className="flex justify-end">
              <Button type="submit" loading={updateSettings.isPending}>
                <Save className="h-4 w-4" /> Save preferences
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Privacy & Data Management */}
      <Card className="border-destructive/30">
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-base font-semibold">
            <ShieldAlert className="h-5 w-5 text-destructive" aria-hidden /> Privacy & Data Control
          </div>
          <p className="text-sm text-muted-foreground">
            Your profile, resumes, version history, and ATS reports are stored privately and isolated via Row Level Security.
            Deleting your account permanently removes your authentication record and cascades deletion across every table immediately.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" loading={exportingData} onClick={() => void handleExportPersonalData()}>
              <Download className="h-4 w-4" /> Export my data (JSON)
            </Button>
            <Button variant="destructive" onClick={() => { setDeleteConfirmText(''); setDeleteOpen(true) }}>
              <Trash2 className="h-4 w-4" /> Delete account
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        destructive
        title="Permanently delete your account?"
        description="This action cannot be undone. Your profile, all resumes, version snapshots, ATS reports, and preferences will be permanently erased."
        confirmLabel="Delete my account"
        loading={deleting}
        onConfirm={handleDeleteAccount}
      >
        <Field label='Type "DELETE" to confirm' htmlFor="confirm-delete">
          <Input
            id="confirm-delete"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
          />
        </Field>
      </ConfirmDialog>
    </div>
  )
}
