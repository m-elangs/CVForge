import { test, expect } from '@playwright/test'

const hasSupabase = Boolean(process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY)

test.describe('Public Landing & Navigation', () => {
  test('renders landing page with hero, templates, and CTA', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Build Your Career\. Create Your Future\./i })).toBeVisible()
    await expect(page.getByRole('link', { name: /Create Your Resume/i }).first()).toBeVisible()
    await expect(page.getByText('Classic Professional')).toBeVisible()
    await expect(page.getByText('Technical Resume')).toBeVisible()
  })

  test('protects private routes when unauthenticated', async ({ page }) => {
    await page.goto('/dashboard')
    if (hasSupabase) {
      await expect(page).toHaveURL(/\/login/)
    } else {
      await expect(page.getByText(/Backend not configured/i)).toBeVisible()
    }
  })
})

/**
 * Full end-to-end user scenarios against a live Supabase backend.
 * Run with VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and E2E_RUN_FULL=1
 * (with email confirmation disabled in local/staging Supabase Auth settings).
 */
test.describe('Full Multi-User E2E Workflows (requires configured Supabase)', () => {
  test.skip(!hasSupabase || process.env.E2E_RUN_FULL !== '1', 'Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and E2E_RUN_FULL=1 to run full E2E scenarios.')

  const stamp = Date.now()
  const emailA = `e2e-user-a-${stamp}@example.com`
  const emailB = `e2e-user-b-${stamp}@example.com`
  const pass = 'StrongPass123'
  let resumeAId = ''

  test('Scenario 1–5: Register, Profile, Create/Edit/Autosave Resume, Version History, ATS Checker, PDF Export', async ({ page }) => {
    // 1. Register User A
    await page.goto('/register')
    await page.getByLabel(/Full name/i).fill('Alice Tester')
    await page.getByLabel(/^Email/i).fill(emailA)
    await page.getByLabel(/^Password/i).fill(pass)
    await page.getByLabel(/Confirm password/i).fill(pass)
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: /Create account/i }).click()
    await expect(page).toHaveURL(/\/dashboard/)

    // 2. Profile creation
    await page.goto('/profile')
    await page.getByLabel(/Professional title/i).fill('Software Engineer')
    await page.getByLabel(/City & country/i).fill('Jakarta, Indonesia')
    await page.getByRole('button', { name: /Save personal info/i }).click()
    await expect(page.getByText(/Profile saved/i)).toBeVisible()

    // 3. Create & save resume
    await page.goto('/resumes/new')
    await page.getByLabel(/Resume title/i).fill('Software Engineer Resume')
    await page.getByRole('button', { name: /2\. Personal/i }).click()
    await page.getByRole('button', { name: /Import from Profile/i }).click()
    await page.getByRole('button', { name: /3\. Summary/i }).click()
    await page.getByLabel(/Professional summary/i).fill(
      'Software engineer with 5 years of experience building React and TypeScript web applications with measurable performance impact.',
    )
    await page.getByRole('button', { name: /Save Resume/i }).click()
    await expect(page).toHaveURL(/\/resumes\/[0-9a-f-]+\/edit/)
    resumeAId = page.url().split('/resumes/')[1]!.split('/')[0]!

    // Reload and verify persistence
    await page.reload()
    await expect(page.getByLabel(/Resume title/i)).toHaveValue('Software Engineer Resume')

    // 4. Edit & wait for autosave + save checkpoint
    await page.getByRole('button', { name: /3\. Summary/i }).click()
    await page.getByLabel(/Professional summary/i).fill(
      'Senior software engineer focused on React, TypeScript, PostgreSQL, and automated testing with 40% faster page loads.',
    )
    await expect(page.getByText(/All changes saved/i)).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: /Save Checkpoint/i }).click()
    await page.getByLabel(/Change description/i).fill('Updated summary v2')
    await page.getByRole('button', { name: /^Save checkpoint$/i }).click()
    await expect(page.getByText(/Version snapshot saved/i)).toBeVisible()

    // 5. Version history compare & non-destructive restore
    await page.goto(`/resumes/${resumeAId}/versions`)
    await expect(page.getByText(/Version 2/i)).toBeVisible()
    await page.getByRole('button', { name: /^Restore$/i }).first().click()
    await page.getByRole('button', { name: /Restore version/i }).click()
    await expect(page.getByText(/Version restored/i)).toBeVisible()

    // 6. ATS Checker
    await page.goto(`/ats-checker?resumeId=${resumeAId}`)
    await page.getByLabel(/Job description/i).fill('Looking for a React TypeScript PostgreSQL engineer.')
    await page.getByRole('button', { name: /Analyze Resume/i }).click()
    await expect(page.getByTestId('ats-overall-score')).toBeVisible()
    await page.getByRole('button', { name: /Save Report/i }).click()
    await expect(page.getByText(/ATS report saved/i)).toBeVisible()

    // 7. PDF Export dialog
    await page.goto(`/resumes/${resumeAId}/edit`)
    await page.getByRole('button', { name: /Export PDF/i }).first().click()
    await expect(page.getByRole('heading', { name: /Export Resume to PDF/i })).toBeVisible()
  })

  test('Scenario 6: Security isolation — User B cannot access User A resume or versions', async ({ page }) => {
    test.skip(!resumeAId, 'Requires Scenario 1 to have created User A resume')
    await page.goto('/register')
    await page.getByLabel(/Full name/i).fill('Bob Intruder')
    await page.getByLabel(/^Email/i).fill(emailB)
    await page.getByLabel(/^Password/i).fill(pass)
    await page.getByLabel(/Confirm password/i).fill(pass)
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: /Create account/i }).click()
    await expect(page).toHaveURL(/\/dashboard/)

    await page.goto(`/resumes/${resumeAId}/edit`)
    await expect(page.getByRole('alert')).toBeVisible()

    await page.goto(`/resumes/${resumeAId}/versions`)
    await expect(page.getByRole('alert')).toBeVisible()
  })
})
