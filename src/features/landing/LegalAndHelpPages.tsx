import { Link } from 'react-router-dom'
import { Logo, PageHeader } from '@/components/common/common'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

function LegalShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/"><Logo /></Link>
          <Button variant="outline" size="sm" asChild><Link to="/">Back to home</Link></Button>
        </div>
        <Card>
          <CardContent className="space-y-4 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
            <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
            {children}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of Service">
      <p>CVForge provides tools to author, version, analyze, and export resumes. You retain full ownership of all career information and documents you enter.</p>
      <p>The ATS compatibility checker offers heuristic guidance only and does not guarantee employment or screening outcomes.</p>
      <p>You agree to keep your account credentials secure and not to misuse the service or attempt unauthorized access to other users&apos; data.</p>
    </LegalShell>
  )
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy">
      <p>CVForge stores your profile details, resumes, version snapshots, ATS reports, and application preferences strictly to deliver the service to your account.</p>
      <p>All private tables enforce PostgreSQL Row Level Security so only your authenticated account can read or modify your records.</p>
      <p>You can export all of your stored data as JSON or permanently delete your account and every associated record at any time from Settings → Privacy.</p>
    </LegalShell>
  )
}

export function HelpPage() {
  return (
    <div>
      <PageHeader
        title="Help & Support"
        description="Quick guides for building ATS-friendly resumes and managing your CVForge account."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {[
          {
            title: 'Master Profile vs. Individual Resumes',
            body: 'Your Profile stores your full career history. When creating or editing a resume, you can import items from your Profile and customize them for that specific job without modifying your master Profile.',
          },
          {
            title: 'Autosave & Version History',
            body: 'Edits autosave automatically after a short pause and are backed up locally if your connection drops. Click "Save Checkpoint" to record a named snapshot, or visit Version History to compare and restore older versions non-destructively.',
          },
          {
            title: 'Understanding the ATS Score',
            body: 'The ATS Checker scores Contact Info (15%), Structure (25%), Formatting (20%), Content Quality (20%), and optional Job Keyword Relevance (20%). Scores are indicative heuristics—always keep your claims truthful.',
          },
          {
            title: 'Exporting High-Quality A4 PDFs',
            body: 'CVForge generates text-based A4 PDFs with selectable text and working hyperlinks. You can also use Print directly from the preview toolbar.',
          },
        ].map((item) => (
          <Card key={item.title}>
            <CardContent className="p-5">
              <h2 className="font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
