import { Document, Link, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import type { ResumeContent, ResumeSettings } from '@/types/resume'
import { getTemplate } from '@/features/templates/catalog'
import { buildBlocks, type DocBlock, type DocLanguage } from '@/features/templates/docModel'
import { MARGIN_X_PT, MARGIN_Y_PT, PDF_FONTS, blockGap, keepsWithNext } from '@/features/templates/layout'
import { buildPdfFilename } from './filename'

const safeHref = (href?: string): string | undefined =>
  href && /^(https?:\/\/|mailto:)/i.test(href) ? href : undefined

export function ResumePdfDocument({
  content, settings, language = 'en', title,
}: {
  content: ResumeContent; settings: ResumeSettings; language?: DocLanguage; title?: string
}) {
  const template = getTemplate(settings.templateSlug)
  const { style } = template
  const fonts = PDF_FONTS[style.fontFamily]
  const size = style.baseSize * settings.fontScale
  const blocks = buildBlocks(content, template, language)

  const styles = StyleSheet.create({
    page: {
      paddingHorizontal: MARGIN_X_PT,
      paddingVertical: MARGIN_Y_PT,
      fontFamily: fonts.regular,
      fontSize: size,
      lineHeight: style.lineHeight,
      color: '#111111',
      backgroundColor: '#FFFFFF',
    },
    bold: { fontFamily: fonts.bold },
    italic: { fontFamily: fonts.italic },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    link: { color: '#111111', textDecoration: 'underline' },
    bulletRow: { flexDirection: 'row', paddingLeft: 8 },
    bulletDot: { width: 10, fontFamily: fonts.bold },
    bulletText: { flex: 1 },
  })

  const headingStyle = () => {
    const base = {
      fontFamily: fonts.bold,
      fontSize: size * 1.05,
      color: style.accentHeadings ? settings.accentColor : '#111111',
    }
    switch (style.headingStyle) {
      case 'rule':
        return { ...base, textTransform: 'uppercase' as const, borderBottomWidth: 0.75, borderBottomColor: '#333333', paddingBottom: 2, letterSpacing: 0.6 }
      case 'caps':
        return { ...base, textTransform: 'uppercase' as const, letterSpacing: 1.4 }
      case 'bar':
        return { ...base, borderLeftWidth: 3, borderLeftColor: settings.accentColor, paddingLeft: 6 }
      default:
        return base
    }
  }

  const renderLink = (text: string, href?: string, key?: string | number) => {
    const safe = safeHref(href)
    if (!safe) return <Text key={key}>{text}</Text>
    return <Link key={key} src={safe} style={styles.link}>{text}</Link>
  }

  const renderBlock = (b: DocBlock, i: number) => {
    const gap = i === 0 ? 0 : blockGap(blocks[i - 1], b, style)
    const wrap = !keepsWithNext(b)

    switch (b.type) {
      case 'header':
        return (
          <View key={i} style={{ marginTop: gap, textAlign: style.headerAlign }} wrap={false}>
            {b.name ? <Text style={{ fontFamily: fonts.bold, fontSize: style.nameSize * (size / style.baseSize), lineHeight: 1.15 }}>{b.name}</Text> : null}
            {b.title ? <Text style={{ fontSize: size * 1.15, marginTop: 2 }}>{b.title}</Text> : null}
            {b.contacts.length > 0 ? (
              <Text style={{ marginTop: 4 }}>
                {b.contacts.map((c, idx) => (
                  <Text key={idx}>
                    {idx > 0 ? ' | ' : ''}
                    {renderLink(c.text, c.href)}
                  </Text>
                ))}
              </Text>
            ) : null}
          </View>
        )
      case 'heading':
        return (
          <View key={i} style={{ marginTop: gap }} minPresenceAhead={48} wrap={false}>
            <Text style={headingStyle()}>{b.text}</Text>
          </View>
        )
      case 'entryHead':
        return (
          <View key={i} style={{ ...styles.row, marginTop: gap }} minPresenceAhead={28} wrap={false}>
            <Text style={{ flex: 1 }}>
              {b.primary ? <Text style={styles.bold}>{b.primary}</Text> : null}
              {b.primary && b.secondary ? ', ' : ''}
              {b.secondary ? <Text>{b.secondary}</Text> : null}
              {b.extra ? <Text style={styles.italic}>{` (${b.extra})`}</Text> : null}
              {b.links.map((l, idx) => (
                <Text key={idx}>{' — '}{renderLink(l.text, l.href)}</Text>
              ))}
            </Text>
            {b.dates ? <Text style={{ flexShrink: 0 }}>{b.dates}</Text> : null}
          </View>
        )
      case 'bullet':
        return (
          <View key={i} style={{ ...styles.bulletRow, marginTop: gap }} wrap={wrap}>
            <Text style={styles.bulletDot}>•</Text>
            <Text style={styles.bulletText}>{b.text}</Text>
          </View>
        )
      case 'para':
        return <Text key={i} style={{ marginTop: gap }}>{b.text}</Text>
      case 'skillGroup':
        return (
          <Text key={i} style={{ marginTop: gap }}>
            {b.label ? <Text style={styles.bold}>{b.label}: </Text> : null}
            {b.items}
          </Text>
        )
      case 'line':
        return (
          <View key={i} style={{ ...styles.row, marginTop: gap }} wrap={false}>
            <Text style={{ flex: 1 }}>
              {b.text}
              {b.link ? <Text>{' — '}{renderLink(b.link.text, b.link.href)}</Text> : null}
            </Text>
            {b.dates ? <Text style={{ flexShrink: 0 }}>{b.dates}</Text> : null}
          </View>
        )
    }
  }

  return (
    <Document
      title={title || content.personal.fullName || 'Resume'}
      author={content.personal.fullName || 'CVForge User'}
      creator="CVForge"
      producer="CVForge"
    >
      <Page size="A4" style={styles.page}>
        {blocks.map((b, i) => renderBlock(b, i))}
      </Page>
    </Document>
  )
}

export async function generateResumePdfBlob(opts: {
  content: ResumeContent
  settings: ResumeSettings
  language?: DocLanguage
  title?: string
}): Promise<Blob> {
  return pdf(
    <ResumePdfDocument
      content={opts.content}
      settings={opts.settings}
      language={opts.language}
      title={opts.title}
    />,
  ).toBlob()
}

export async function downloadResumePdf(opts: {
  content: ResumeContent
  settings: ResumeSettings
  language?: DocLanguage
  title?: string
}): Promise<string> {
  const blob = await generateResumePdfBlob(opts)
  const filename = buildPdfFilename({ fullName: opts.content.personal.fullName, title: opts.title })
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  return filename
}
