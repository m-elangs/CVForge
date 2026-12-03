import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LoginPage, RegisterPage, safeNext } from '@/features/auth/pages'
import { AtsCheckerPage } from '@/features/ats/AtsCheckerPage'
import { VersionsPage } from '@/features/versions/VersionsPage'
import { sampleContent } from '../unit/fixtures'
import { DEFAULT_SETTINGS, cloneContent } from '@/lib/utilities/resume'
import type { Resume, ResumeVersion } from '@/types/resume'

vi.mock('@/services/auth', () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
  updateEmail: vi.fn(),
  updateFullName: vi.fn(),
  reauthenticate: vi.fn(),
  deleteAccount: vi.fn(),
  exportMyData: vi.fn(),
}))

vi.mock('@/services/resumes', () => ({
  listResumes: vi.fn(),
  getResume: vi.fn(),
  getResumeStats: vi.fn(),
  createResume: vi.fn(),
  saveResume: vi.fn(),
  duplicateResume: vi.fn(),
  renameResume: vi.fn(),
  setResumeStatus: vi.fn(),
  setDefaultResume: vi.fn(),
  deleteResume: vi.fn(),
  listVersions: vi.fn(),
  restoreVersion: vi.fn(),
}))

vi.mock('@/services/ats', () => ({
  saveReport: vi.fn(),
  listReports: vi.fn(),
  deleteReport: vi.fn(),
}))

import * as authSvc from '@/services/auth'
import * as resumeSvc from '@/services/resumes'
import * as atsSvc from '@/services/ats'

const wrap = (ui: React.ReactNode, initialEntries: string[] = ['/']) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const mockResume: Resume = {
  id: 'res-1',
  userId: 'user-a',
  title: 'Frontend Developer Resume',
  targetPosition: 'Frontend Developer',
  targetCompany: 'Acme',
  templateId: null,
  language: 'en',
  content: sampleContent(),
  settings: DEFAULT_SETTINGS,
  status: 'draft',
  isDefault: false,
  revision: 2,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
}

describe('Integration: Auth flows & open-redirect protection', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects external redirect URLs in safeNext', () => {
    expect(safeNext('https://evil.com')).toBe('/dashboard')
    expect(safeNext('//evil.com')).toBe('/dashboard')
    expect(safeNext('/resumes/123/edit')).toBe('/resumes/123/edit')
  })

  it('validates login form and calls signIn', async () => {
    vi.mocked(authSvc.signIn).mockResolvedValueOnce(undefined)
    wrap(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Dashboard Home</div>} />
      </Routes>,
      ['/login'],
    )
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/email/i), 'jane@example.com')
    await user.type(screen.getByLabelText(/password/i), 'Passw0rdX')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => expect(authSvc.signIn).toHaveBeenCalledWith('jane@example.com', 'Passw0rdX'))
    expect(await screen.findByText('Dashboard Home')).toBeInTheDocument()
  })

  it('validates registration form and navigates to verify-email when required', async () => {
    vi.mocked(authSvc.signUp).mockResolvedValueOnce({ needsVerification: true })
    wrap(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<div>Verify Email Screen</div>} />
      </Routes>,
      ['/register'],
    )
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/full name/i), 'Jane Doe')
    await user.type(screen.getByLabelText(/^email/i), 'jane@example.com')
    await user.type(screen.getByLabelText(/^password/i), 'Passw0rdX')
    await user.type(screen.getByLabelText(/confirm password/i), 'Passw0rdX')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(await screen.findByText('Verify Email Screen')).toBeInTheDocument()
  })
})

describe('Integration: ATS Checker & Report Persistence', () => {
  beforeEach(() => vi.clearAllMocks())

  it('runs ATS analysis with a job description and saves report', async () => {
    vi.mocked(resumeSvc.listResumes).mockResolvedValue({ items: [mockResume], total: 1 })
    vi.mocked(atsSvc.listReports).mockResolvedValue([])
    vi.mocked(atsSvc.saveReport).mockResolvedValue({
      id: 'rep-1',
      resumeId: mockResume.id,
      overall: 85,
      createdAt: new Date().toISOString(),
      targetTitle: 'Frontend Developer',
      jobDescription: 'React TypeScript Kubernetes',
      result: {
        overall: 85, label: 'Good', categories: [], checks: [], keywords: null, recommendations: [], disclaimer: '',
      },
    })

    wrap(<AtsCheckerPage />)
    const user = userEvent.setup()
    const jd = await screen.findByLabelText(/job description/i)
    await user.type(jd, 'React TypeScript Kubernetes')
    await user.click(screen.getByRole('button', { name: /analyze resume/i }))

    expect(await screen.findByTestId('ats-overall-score')).toBeInTheDocument()
    expect(screen.getByText(/job keyword comparison/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /save report/i }))
    await waitFor(() => expect(atsSvc.saveReport).toHaveBeenCalledTimes(1))
  })
})

describe('Integration: Version History Compare & Non-Destructive Restore', () => {
  beforeEach(() => vi.clearAllMocks())

  it('displays diff between two versions and restores non-destructively after confirmation', async () => {
    const v1Content = sampleContent()
    const v2Content = cloneContent(v1Content)
    v2Content.summary = 'Updated summary for version 2'

    const versions: ResumeVersion[] = [
      { id: 'v2', resumeId: 'res-1', versionNumber: 2, content: v2Content, settings: DEFAULT_SETTINGS, changeDescription: 'Updated summary', createdAt: '2026-01-02T00:00:00Z' },
      { id: 'v1', resumeId: 'res-1', versionNumber: 1, content: v1Content, settings: DEFAULT_SETTINGS, changeDescription: 'Initial version', createdAt: '2026-01-01T00:00:00Z' },
    ]
    vi.mocked(resumeSvc.getResume).mockResolvedValue(mockResume)
    vi.mocked(resumeSvc.listVersions).mockResolvedValue(versions)
    vi.mocked(resumeSvc.restoreVersion).mockResolvedValue({ ...mockResume, revision: 3 })

    wrap(
      <Routes>
        <Route path="/resumes/:id/versions" element={<VersionsPage />} />
      </Routes>,
      ['/resumes/res-1/versions'],
    )

    expect(await screen.findByText(/Updated summary for version 2/)).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /^restore$/i }))
    expect(await screen.findByText(/restore version 1\?/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /restore version/i }))

    await waitFor(() => expect(resumeSvc.restoreVersion).toHaveBeenCalledWith('res-1', 'v1'))
  })
})
