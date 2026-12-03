import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, Badge } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { PageHeader } from '@/components/common/common'
import { ResumeDocument } from '@/components/resume/ResumeDocument'
import { ResumePreview } from '@/components/resume/ResumePreview'
import { TEMPLATES, type TemplateDefinition } from '@/features/templates/catalog'
import { DEFAULT_SETTINGS, emptyContent, sectionFactories } from '@/lib/utilities/resume'
import type { ResumeContent } from '@/types/resume'

const DEMO_CONTENT: ResumeContent = {
  ...emptyContent(),
  personal: {
    fullName: 'Jordan Taylor',
    title: 'Software Engineer',
    email: 'jordan.taylor@example.com',
    phone: '+1 555-0142',
    location: 'Seattle, WA',
    linkedin: 'https://linkedin.com/in/jordantaylor',
    github: 'https://github.com/jordantaylor',
    portfolio: '',
    website: '',
  },
  summary:
    'Software engineer with 4+ years of experience designing reliable web applications and APIs. Focused on clean architecture, automated testing, and measurable performance improvements.',
  experience: [
    {
      ...sectionFactories.experience(),
      id: 'demo-exp-1',
      title: 'Software Engineer',
      company: 'Northstar Systems',
      location: 'Seattle, WA',
      startDate: '2022-03',
      endDate: '',
      current: true,
      responsibilities: '- Built customer-facing React and TypeScript workflows\n- Designed PostgreSQL schemas with Row Level Security',
      achievements: '- Reduced API p95 latency by 42% through query indexing',
    },
  ],
  education: [
    {
      ...sectionFactories.education(),
      id: 'demo-edu-1',
      institution: 'University of Washington',
      degree: 'B.S.',
      field: 'Computer Science',
      startDate: '2017-09',
      endDate: '2021-06',
      gpa: '3.8',
      description: '',
    },
  ],
  skills: [
    { id: 's1', name: 'TypeScript', category: 'Languages', level: '' },
    { id: 's2', name: 'React', category: 'Frontend', level: '' },
    { id: 's3', name: 'PostgreSQL', category: 'Backend', level: '' },
    { id: 's4', name: 'Node.js', category: 'Backend', level: '' },
  ],
  projects: [
    {
      ...sectionFactories.project(),
      id: 'demo-p1',
      name: 'OpenMetrics CLI',
      role: 'Author',
      technologies: 'TypeScript, Node.js',
      description: '- CLI tool for auditing web performance budgets in CI pipelines',
    },
  ],
}

export function TemplatesPage() {
  const [preview, setPreview] = useState<TemplateDefinition | null>(null)

  return (
    <div>
      <PageHeader
        title="ATS-Friendly Templates"
        description="Every template uses a single-column layout, standard headings, and readable typography for reliable ATS parsing."
      />

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((t) => (
          <Card key={t.slug} className="flex flex-col overflow-hidden">
            <div className="flex h-56 items-start justify-center overflow-hidden border-b border-border bg-muted p-3">
              <div className="pointer-events-none select-none overflow-hidden rounded-sm shadow-sm">
                <ResumeDocument
                  content={DEMO_CONTENT}
                  settings={{ ...DEFAULT_SETTINGS, templateSlug: t.slug }}
                  scale={0.26}
                />
              </div>
            </div>
            <CardContent className="flex flex-1 flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{t.name}</h2>
                  <p className="text-xs capitalize text-muted-foreground">{t.category}</p>
                </div>
                <Badge tone={t.ats === 'excellent' ? 'success' : 'primary'}>ATS: {t.ats}</Badge>
              </div>
              <p className="flex-1 text-sm text-muted-foreground">{t.description}</p>
              <p className="text-xs text-muted-foreground">{t.atsNote}</p>
              <div className="mt-2 flex gap-2">
                <Button className="flex-1" size="sm" asChild>
                  <Link to={`/resumes/new?template=${t.slug}`}>Use template</Link>
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPreview(t)}>
                  <Eye className="h-3.5 w-3.5" /> Preview
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent wide>
          {preview && (
            <>
              <DialogTitle>{preview.name}</DialogTitle>
              <DialogDescription>{preview.description}</DialogDescription>
              <div className="mt-4 h-[70vh]">
                <ResumePreview
                  content={DEMO_CONTENT}
                  settings={{ ...DEFAULT_SETTINGS, templateSlug: preview.slug }}
                  className="h-full"
                  showPrint={false}
                />
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPreview(null)}>Close</Button>
                <Button asChild><Link to={`/resumes/new?template=${preview.slug}`}>Use this template</Link></Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
