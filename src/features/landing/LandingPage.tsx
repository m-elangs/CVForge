import { Link } from 'react-router-dom'
import {
  ArrowRight, CheckCircle2, FileCheck2, FileText, History, Layers, Lock, ScanSearch, Sparkles, UserCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, Badge } from '@/components/ui/card'
import { Logo } from '@/components/common/common'
import { TEMPLATES } from '@/features/templates/catalog'
import { useAuthStore } from '@/stores/auth'

const FEATURES = [
  { icon: UserCheck, title: 'Centralized career profile', desc: 'Store your experience, education, skills, and projects once. Pull them into any tailored resume without retyping.' },
  { icon: Layers, title: 'Multiple tailored resumes', desc: 'Maintain independent CVs for Frontend, Backend, Data Analyst, or Internship roles from one clean dashboard.' },
  { icon: ScanSearch, title: 'Transparent ATS checker', desc: 'Heuristic checks on contact info, structure, formatting, content quality, and job-description keyword coverage.' },
  { icon: History, title: 'Full version history', desc: 'Automatic checkpoints, side-by-side diffs, and non-destructive restores so you never lose a strong draft.' },
  { icon: FileCheck2, title: 'Selectable-text A4 PDFs', desc: 'Exports real text-based PDFs with active links and clean page breaks — never blurry screenshots.' },
  { icon: Lock, title: 'Privacy by design', desc: 'Every record is isolated per user at the database layer with PostgreSQL Row Level Security.' },
]

const STEPS = [
  { n: '1', title: 'Build your career profile', desc: 'Add your work history, education, skills, projects, and certifications in one place.' },
  { n: '2', title: 'Pick an ATS-friendly template', desc: 'Choose from six single-column templates built for readability and clean parsing.' },
  { n: '3', title: 'Tailor, check & export', desc: 'Watch the live A4 preview update, run an ATS check against a job post, and download a crisp PDF.' },
]

const FAQS = [
  { q: 'Does CVForge guarantee my resume will pass every ATS?', a: 'No tool can guarantee employer screening outcomes. CVForge provides transparent, rule-based heuristic checks to help you avoid common formatting and content pitfalls.' },
  { q: 'Are exported PDFs selectable text or images?', a: 'Real selectable text with standard PDF fonts and clickable links. We avoid screenshot-based PDFs because they hurt readability and ATS parsing.' },
  { q: 'Can I keep different resumes for different roles?', a: 'Yes. Each resume is independent — editing or duplicating one never alters your master profile or your other resumes.' },
  { q: 'How is my personal data protected?', a: 'All user tables enforce PostgreSQL Row Level Security (RLS) via Supabase Auth. Only your authenticated account can read or modify your records, and you can export or delete your account at any time.' },
]

export function LandingPage() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* 1. Navigation bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="CVForge home"><Logo /></Link>
          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#how-it-works" className="hover:text-foreground">How it works</a>
            <a href="#templates" className="hover:text-foreground">Templates</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild><Link to="/dashboard">Go to Dashboard</Link></Button>
            ) : (
              <>
                <Button variant="ghost" asChild><Link to="/login">Sign in</Link></Button>
                <Button asChild><Link to="/register">Create Your Resume</Link></Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
        <Badge tone="primary" className="mb-4">
          <Sparkles className="h-3.5 w-3.5" /> Multi-User ATS Resume Platform
        </Badge>
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Build Your Career. Create Your Future.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
          Create professional ATS-friendly resumes, manage your career information, and keep every version organized in one place.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link to={user ? '/resumes/new' : '/register'}>
              Create Your Resume <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href="#templates">Explore Templates</a>
          </Button>
        </div>

        {/* 3. Product preview */}
        <div className="mx-auto mt-14 max-w-5xl rounded-xl border border-border bg-card p-3 shadow-soft sm:p-5">
          <div className="grid gap-4 rounded-lg border border-border bg-muted/60 p-4 text-left md:grid-cols-12">
            <div className="space-y-3 md:col-span-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Editor · Step 4 of 9</span>
                <Badge tone="success">All changes saved</Badge>
              </div>
              <div className="rounded-md border border-border bg-card p-3">
                <div className="text-sm font-semibold">Senior Frontend Engineer</div>
                <div className="text-xs text-muted-foreground">Acme Corp · Jan 2022 – Present</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                  <li>Reduced checkout latency by 38% across 2M monthly sessions</li>
                  <li>Led TypeScript strict-mode migration with zero regressions</li>
                </ul>
              </div>
              <div className="rounded-md border border-border bg-card p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">ATS Heuristic Score</span>
                  <span className="font-semibold text-success">92 / 100 · Excellent</span>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-muted">
                  <div className="h-2 w-[92%] rounded-full bg-success" />
                </div>
              </div>
            </div>
            <div className="rounded-md border border-border bg-white p-5 text-slate-900 shadow-sm md:col-span-7">
              <div className="border-b border-slate-300 pb-2 text-center">
                <div className="font-serif text-lg font-bold">Alex Rivera</div>
                <div className="text-xs text-slate-600">alex@example.com | +1 555-0199 | Austin, TX | github.com/alexrivera</div>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div className="border-b border-slate-400 font-serif font-bold uppercase tracking-wide">Work Experience</div>
                <div className="flex justify-between font-semibold">
                  <span>Senior Frontend Engineer, Acme Corp</span>
                  <span>Jan 2022 – Present</span>
                </div>
                <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                  <li>Reduced checkout latency by 38% across 2M monthly sessions.</li>
                  <li>Led TypeScript strict-mode migration across 14 packages.</li>
                </ul>
                <div className="mt-2 border-b border-slate-400 font-serif font-bold uppercase tracking-wide">Skills</div>
                <p className="text-slate-700"><strong>Frontend:</strong> React, TypeScript, Tailwind CSS, Accessibility</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key features */}
      <section id="features" className="border-t border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight">Everything you need for a focused job search</h2>
            <p className="mt-2 text-muted-foreground">Minimalist tools that respect your time and produce clean, parseable documents.</p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <Card key={title}>
                <CardContent className="p-6">
                  <div className="mb-3 inline-flex rounded-md bg-primary-soft p-2.5 text-primary">
                    <Icon className="h-5 w-5" aria-hidden />
                  </div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How it works */}
      <section id="how-it-works" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">How CVForge works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-lg border border-border bg-card p-6">
                <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {s.n}
                </div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ATS-friendly templates */}
      <section id="templates" className="border-t border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight">Six ATS-friendly templates</h2>
            <p className="mt-2 text-muted-foreground">Single-column, standard headings, readable typography, zero tables or decorative clutter.</p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
              <Card key={t.slug}>
                <CardContent className="flex h-full flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{t.name}</h3>
                    <Badge tone={t.ats === 'excellent' ? 'success' : 'primary'}>ATS: {t.ats}</Badge>
                  </div>
                  <p className="mt-2 flex-1 text-sm text-muted-foreground">{t.description}</p>
                  <p className="mt-3 text-xs text-muted-foreground">{t.atsNote}</p>
                  <Button variant="outline" size="sm" className="mt-4" asChild>
                    <Link to={user ? `/resumes/new?template=${t.slug}` : '/register'}>Use template</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Benefits */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Built for reliability, not gimmicks</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              'Autosave with local draft recovery during network drops',
              'Optimistic concurrency prevents stale tabs overwriting edits',
              'Non-destructive version history with diff viewer',
              'Real selectable-text PDF export in A4 format',
              'Honest ATS scoring — never pushes fake keywords',
              'Light & dark mode with full keyboard accessibility',
            ].map((b) => (
              <div key={b} className="flex items-start gap-2.5 rounded-md border border-border bg-card p-4 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                <span>{b}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FAQ */}
      <section id="faq" className="border-t border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Frequently asked questions</h2>
          <div className="mt-8 space-y-4">
            {FAQS.map((f) => (
              <div key={f.q} className="rounded-lg border border-border bg-background p-5">
                <h3 className="font-semibold">{f.q}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Call to action */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="rounded-xl border border-border bg-card p-8 shadow-soft sm:p-12">
            <FileText className="mx-auto mb-3 h-8 w-8 text-primary" aria-hidden />
            <h2 className="text-2xl font-semibold sm:text-3xl">Ready to craft your next resume?</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              Set up your career profile once and tailor ATS-friendly resumes for every opportunity.
            </p>
            <Button size="lg" className="mt-6" asChild>
              <Link to={user ? '/dashboard' : '/register'}>Create Your Resume</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="border-t border-border bg-card py-8 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <Logo />
          <div className="flex flex-wrap gap-5">
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link>
            <Link to="/login" className="hover:text-foreground">Sign in</Link>
            <Link to="/register" className="hover:text-foreground">Register</Link>
          </div>
          <span>© {new Date().getFullYear()} CVForge</span>
        </div>
      </footer>
    </div>
  )
}
