const strip = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s-]/g, ' ')
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .join('_')

/**
 * Builds a safe, human-friendly PDF filename, e.g. "John_Doe_Web_Developer_CV.pdf".
 * A trailing "Resume"/"CV" in the title is dropped to avoid "…_Resume_CV".
 */
export function buildPdfFilename(opts: { fullName?: string; title?: string }): string {
  const name = strip(opts.fullName ?? '')
  const title = strip((opts.title ?? '').replace(/\b(resume|cv|curriculum vitae)\b\s*$/i, ''))
  const parts = [name, title].filter(Boolean)
  const base = parts.length ? `${parts.join('_')}_CV` : 'CVForge_Resume'
  return `${base.slice(0, 100)}.pdf`
}
