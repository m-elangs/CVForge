import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle, AlertTriangle, CheckCircle2, Download, Info, RefreshCw, Save, ScanSearch, Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent } from '@/components/ui/card'
import { Input, Select, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState, Field, PageHeader, Spinner } from '@/components/common/common'
import { analyzeResume, type AtsResult, type CheckStatus } from '@/features/ats/engine'
import { getTemplate, templateTraits } from '@/features/templates/catalog'
import { useDeleteReport, useReports, useResumeList, useSaveReport } from '@/hooks/queries'
import type { StoredReport } from '@/services/ats'

const scoreTone = (score: number) =>
  score >= 90 ? 'success' : score >= 75 ? 'primary' : score >= 60 ? 'warning' : 'danger'

const checkIcon: Record<CheckStatus, typeof CheckCircle2> = {
  pass: CheckCircle2,
  warning: AlertTriangle,
  critical: AlertCircle,
  info: Info,
}

const checkColor: Record<CheckStatus, string> = {
  pass: 'text-success',
  warning: 'text-warning',
  critical: 'text-destructive',
  info: 'text-muted-foreground',
}

export function AtsCheckerPage() {
  const [params] = useSearchParams()
  const resumesQuery = useResumeList({ status: 'all', limit: 100 })
  const resumes = resumesQuery.data?.items ?? []

  const [selectedId, setSelectedId] = useState<string>(params.get('resumeId') ?? '')
  const [targetTitle, setTargetTitle] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [activeResult, setActiveResult] = useState<AtsResult | null>(null)
  const [viewingReport, setViewingReport] = useState<StoredReport | null>(null)

  const reportsQuery = useReports(selectedId || undefined)
  const saveReport = useSaveReport()
  const deleteReport = useDeleteReport()

  useEffect(() => {
    if (!selectedId && resumes.length > 0) {
      setSelectedId(resumes[0]!.id)
    }
  }, [selectedId, resumes])

  const selectedResume = resumes.find((r) => r.id === selectedId) ?? null

  useEffect(() => {
    if (selectedResume && !targetTitle) {
      setTargetTitle(selectedResume.targetPosition)
    }
  }, [selectedResume, targetTitle])

  const runAnalysis = () => {
    if (!selectedResume) return
    const tmpl = getTemplate(selectedResume.settings.templateSlug)
    const res = analyzeResume(selectedResume.content, {
      targetTitle,
      jobDescription,
      traits: templateTraits(tmpl),
      fontScale: selectedResume.settings.fontScale,
    })
    setViewingReport(null)
    setActiveResult(res)
  }

  const displayed = viewingReport ? viewingReport.result : activeResult

  const downloadReport = () => {
    if (!displayed || !selectedResume) return
    const lines = [
      `CVForge ATS Analysis Report`,
      `Resume: ${selectedResume.title}`,
      `Date: ${new Date().toISOString()}`,
      `Overall Score: ${displayed.overall}/100 (${displayed.label})`,
      ``,
      `Disclaimer: ${displayed.disclaimer}`,
      ``,
      `Category Breakdown:`,
      ...displayed.categories.map((c) => `- ${c.label} (${c.weight}%): ${c.score === null ? 'Excluded (no job description)' : `${c.score}/100`}`),
      ``,
      `Recommendations:`,
      ...(displayed.recommendations.length ? displayed.recommendations.map((r) => `- ${r}`) : ['- None — strong result!']),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ATS_Report_${selectedResume.title.replace(/\W+/g, '_')}.txt`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  if (resumesQuery.isLoading) return <Spinner label="Loading resumes" />
  if (resumesQuery.isError) return <ErrorState message="Could not load resumes." onRetry={() => void resumesQuery.refetch()} />

  return (
    <div className="space-y-6">
      <PageHeader
        title="ATS Compatibility Checker"
        description="Transparent rule-based heuristic analysis of contact info, structure, formatting, content quality, and job-description keyword coverage."
      />

      {resumes.length === 0 ? (
        <EmptyState
          icon={ScanSearch}
          title="Create a resume first"
          description="Once you have at least one resume, you can analyze it here and save reports."
          action={<Button asChild><Link to="/resumes/new">Create Resume</Link></Button>}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Input panel */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardContent className="space-y-4 p-5">
                <Field label="Select resume" htmlFor="ats-resume">
                  <Select
                    id="ats-resume"
                    value={selectedId}
                    onChange={(e) => {
                      setSelectedId(e.target.value)
                      setActiveResult(null)
                      setViewingReport(null)
                      const next = resumes.find((r) => r.id === e.target.value)
                      setTargetTitle(next?.targetPosition ?? '')
                    }}
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>{r.title}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="Target job title (optional)" htmlFor="ats-title">
                  <Input
                    id="ats-title"
                    value={targetTitle}
                    onChange={(e) => setTargetTitle(e.target.value)}
                    placeholder="e.g. Frontend Developer"
                  />
                </Field>

                <Field
                  label="Job description (optional)"
                  htmlFor="ats-jd"
                  hint="If omitted, keyword relevance is excluded and the remaining categories are normalized proportionally."
                >
                  <Textarea
                    id="ats-jd"
                    rows={6}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste the job posting here to compare matched and missing keywords…"
                  />
                </Field>

                <Button className="w-full" onClick={runAnalysis} disabled={!selectedResume}>
                  <ScanSearch className="h-4 w-4" /> Analyze Resume
                </Button>
              </CardContent>
            </Card>

            {/* Saved reports */}
            <Card>
              <CardContent className="space-y-3 p-5">
                <h2 className="text-sm font-semibold">Saved reports for this resume</h2>
                {reportsQuery.isLoading ? (
                  <Spinner label="Loading reports" />
                ) : (reportsQuery.data?.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">No saved reports yet. Run an analysis and click Save Report.</p>
                ) : (
                  <div className="space-y-2">
                    {reportsQuery.data!.map((rep) => (
                      <div
                        key={rep.id}
                        className={`flex items-center justify-between gap-2 rounded-md border p-2.5 text-sm ${
                          viewingReport?.id === rep.id ? 'border-primary bg-primary-soft/30' : 'border-border'
                        }`}
                      >
                        <button
                          type="button"
                          className="min-w-0 flex-1 cursor-pointer text-left"
                          onClick={() => setViewingReport(rep)}
                        >
                          <div className="flex items-center gap-2">
                            <Badge tone={scoreTone(rep.overall)}>{rep.overall}/100</Badge>
                            <span className="truncate text-xs text-muted-foreground">
                              {new Date(rep.createdAt).toLocaleString()}
                            </span>
                          </div>
                          {rep.targetTitle && <p className="mt-0.5 truncate text-xs font-medium">{rep.targetTitle}</p>}
                        </button>
                        <Button
                          size="icon" variant="ghost" aria-label="Delete report"
                          onClick={() => {
                            if (viewingReport?.id === rep.id) setViewingReport(null)
                            deleteReport.mutate(rep.id)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Results panel */}
          <div className="space-y-4 lg:col-span-7">
            {!displayed ? (
              <Card>
                <CardContent className="p-10 text-center">
                  <ScanSearch className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
                  <h2 className="font-semibold">Ready to analyze</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Click <strong>Analyze Resume</strong> to generate a detailed breakdown and actionable suggestions.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Score card */}
                <Card>
                  <CardContent className="space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {viewingReport ? `Saved report · ${new Date(viewingReport.createdAt).toLocaleDateString()}` : 'Heuristic ATS Score'}
                        </p>
                        <div className="mt-1 flex items-baseline gap-3">
                          <span className="text-4xl font-bold tabular-nums" data-testid="ats-overall-score">{displayed.overall}</span>
                          <span className="text-sm text-muted-foreground">/ 100</span>
                          <Badge tone={scoreTone(displayed.overall)}>{displayed.label}</Badge>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={runAnalysis}>
                          <RefreshCw className="h-3.5 w-3.5" /> Recheck
                        </Button>
                        {!viewingReport && selectedResume && (
                          <Button
                            size="sm"
                            loading={saveReport.isPending}
                            onClick={() =>
                              saveReport.mutate({
                                resumeId: selectedResume.id,
                                result: displayed,
                                ctx: { targetTitle, jobDescription },
                              })
                            }
                          >
                            <Save className="h-3.5 w-3.5" /> Save Report
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={downloadReport}>
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                      </div>
                    </div>

                    <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                      {displayed.disclaimer}
                    </p>

                    {/* Category bars */}
                    <div className="space-y-2.5 pt-2">
                      {displayed.categories.map((cat) => (
                        <div key={cat.id}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="font-medium">{cat.label} <span className="text-muted-foreground">({cat.weight}%)</span></span>
                            <span className="tabular-nums text-muted-foreground">
                              {cat.score === null ? 'Not included (no JD)' : `${cat.score}%`}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-muted">
                            {cat.score !== null && (
                              <div className="h-2 rounded-full bg-primary" style={{ width: `${cat.score}%` }} />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Recommendations */}
                {displayed.recommendations.length > 0 && (
                  <Card>
                    <CardContent className="p-5">
                      <h3 className="mb-2 text-sm font-semibold">Actionable recommendations</h3>
                      <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                        {displayed.recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                {/* Keyword comparison */}
                {displayed.keywords && (
                  <Card>
                    <CardContent className="space-y-4 p-5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Job Keyword Comparison</h3>
                        <Badge tone={scoreTone(displayed.keywords.coverage)}>
                          {displayed.keywords.coverage}% coverage
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Only incorporate missing keywords that genuinely reflect your real skills and experience.
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-1.5 text-xs font-semibold text-success">Matched ({displayed.keywords.matched.length})</div>
                          <div className="flex flex-wrap gap-1.5">
                            {displayed.keywords.matched.map((k) => <Badge key={k} tone="success">{k}</Badge>)}
                          </div>
                        </div>
                        <div>
                          <div className="mb-1.5 text-xs font-semibold text-warning">Missing ({displayed.keywords.missing.length})</div>
                          <div className="flex flex-wrap gap-1.5">
                            {displayed.keywords.missing.map((k) => <Badge key={k} tone="warning">{k}</Badge>)}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Detailed checklist */}
                <Card>
                  <CardContent className="space-y-2 p-5">
                    <h3 className="mb-2 text-sm font-semibold">Detailed checklist</h3>
                    {displayed.checks.map((c) => {
                      const Icon = checkIcon[c.status]
                      return (
                        <div key={c.id} className="flex items-start gap-2.5 rounded-md border border-border p-3 text-sm">
                          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${checkColor[c.status]}`} aria-hidden />
                          <div className="min-w-0 flex-1">
                            <div className="font-medium">{c.title}</div>
                            <div className="text-xs text-muted-foreground">{c.detail}</div>
                            {c.recommendation && <div className="mt-1 text-xs text-primary">{c.recommendation}</div>}
                          </div>
                        </div>
                      )
                    })}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
