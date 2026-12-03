import { supabase } from '@/lib/supabase'
import { toAppError } from '@/lib/errors'
import type { AtsResult, Check, CategoryScore } from '@/features/ats/engine'
import type { KeywordAnalysis } from '@/features/ats/keywords'

export interface StoredReport {
  id: string
  resumeId: string
  overall: number
  createdAt: string
  result: AtsResult
  targetTitle: string
  jobDescription: string
}

interface ReportRow {
  id: string; resume_id: string; overall_score: number; section_score: unknown; findings: unknown
  keyword_analysis: unknown; recommendations: unknown; created_at: string
}

interface FindingsEnvelope { checks: Check[]; label: AtsResult['label']; disclaimer: string; targetTitle: string; jobDescription: string }

function toReport(r: ReportRow): StoredReport {
  const env = (r.findings ?? {}) as Partial<FindingsEnvelope>
  const cats = (r.section_score ?? []) as CategoryScore[]
  const kw = r.keyword_analysis as KeywordAnalysis | Record<string, never> | null
  const keywords = kw && 'matched' in kw ? (kw as KeywordAnalysis) : null
  return {
    id: r.id, resumeId: r.resume_id, overall: r.overall_score, createdAt: r.created_at,
    targetTitle: env.targetTitle ?? '', jobDescription: env.jobDescription ?? '',
    result: {
      overall: r.overall_score,
      label: env.label ?? 'Requires Attention',
      categories: Array.isArray(cats) ? cats : [],
      checks: env.checks ?? [],
      keywords,
      recommendations: Array.isArray(r.recommendations) ? (r.recommendations as string[]) : [],
      disclaimer: env.disclaimer ?? '',
    },
  }
}

export async function saveReport(
  resumeId: string, result: AtsResult, ctx: { targetTitle: string; jobDescription: string },
): Promise<StoredReport> {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw toAppError('Not authenticated')
  const findings: FindingsEnvelope = {
    checks: result.checks, label: result.label, disclaimer: result.disclaimer, ...ctx,
    jobDescription: ctx.jobDescription.slice(0, 8000),
  }
  const { data, error } = await supabase
    .from('ats_reports')
    .insert({
      resume_id: resumeId, user_id: uid, overall_score: result.overall,
      section_score: result.categories, findings, keyword_analysis: result.keywords ?? {},
      recommendations: result.recommendations,
    })
    .select('*').single()
  if (error) throw toAppError(error)
  return toReport(data as ReportRow)
}

export async function listReports(resumeId: string, limit = 20): Promise<StoredReport[]> {
  const { data, error } = await supabase
    .from('ats_reports').select('*').eq('resume_id', resumeId).order('created_at', { ascending: false }).limit(limit)
  if (error) throw toAppError(error)
  return (data as ReportRow[]).map(toReport)
}

export async function deleteReport(id: string): Promise<void> {
  const { error } = await supabase.from('ats_reports').delete().eq('id', id)
  if (error) throw toAppError(error)
}
