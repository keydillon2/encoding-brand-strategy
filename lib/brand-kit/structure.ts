import type { BrandKitResult, BrandKitSection, BrandKitSectionId } from './types'

type SectionDef = {
  id: Exclude<BrandKitSectionId, 'source' | 'readme'>
  title: string
  filename: string
  keywords: RegExp
}

const SECTION_DEFS: SectionDef[] = [
  {
    id: 'overview',
    title: 'Overview',
    filename: '01-overview.md',
    keywords:
      /\b(overview|about|introduction|intro|purpose|mission|vision|brand story|who we are|company)\b/i,
  },
  {
    id: 'voice',
    title: 'Voice & Tone',
    filename: '02-voice-and-tone.md',
    keywords:
      /\b(voice|tone|personality|writing style|language|verbal|how we sound)\b/i,
  },
  {
    id: 'messaging',
    title: 'Messaging',
    filename: '03-messaging.md',
    keywords:
      /\b(messaging|message|tagline|positioning|value proposition|elevator|pillars?|narrative|proof points?)\b/i,
  },
  {
    id: 'visual',
    title: 'Visual Identity',
    filename: '04-visual-identity.md',
    keywords:
      /\b(visual|identity|logo|color|colour|palette|typography|typeface|font|imagery|iconography|photography)\b/i,
  },
  {
    id: 'guidelines',
    title: 'Guidelines',
    filename: '05-guidelines.md',
    keywords:
      /\b(guidelines?|usage|application|rules?|standards?|best practices?|clear\s*space|minimum size)\b/i,
  },
]

function cleanExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\f/g, '\n')
    .replace(/^--\s*\d+\s+of\s+\d+\s*--$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function isLikelyHeading(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed || trimmed.length > 90) return false
  if (/[.!?]$/.test(trimmed) && trimmed.split(/\s+/).length > 8) return false
  if (/^(#{1,6}\s+|chapter\s+\d+|section\s+\d+|\d+[\.\)]\s+)/i.test(trimmed)) return true
  if (trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed) && trimmed.length >= 3) {
    return true
  }
  const words = trimmed.split(/\s+/)
  if (
    words.length <= 8 &&
    words.every((w) => /^[A-Z0-9]/.test(w) || /^(and|of|the|for|to|&)$/i.test(w))
  ) {
    return words.filter((w) => /^[A-Z]/.test(w)).length >= 1
  }
  return false
}

function normalizeHeading(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^(chapter|section)\s+\d+[:.\-\s]*/i, '')
    .replace(/^\d+[\.\)]\s+/, '')
    .trim()
}

function matchSection(heading: string): SectionDef | undefined {
  return SECTION_DEFS.find((def) => def.keywords.test(heading))
}

function toMarkdownBody(title: string, content: string, matched: boolean): string {
  const cleaned = content.trim() || '_No matching content found in the source PDF._'
  const note = matched
    ? ''
    : '\n\n> Auto-structured from PDF text. Review and refine before publishing.\n'
  return `# ${title}\n${note}\n${cleaned}\n`
}

function brandLabel(sourceName: string, documentTitle?: string): string {
  return (
    documentTitle?.trim() ||
    sourceName.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim() ||
    'Brand'
  )
}

export function structureBrandKit(input: {
  text: string
  sourceName: string
  pageCount: number
  documentTitle?: string
}): BrandKitResult {
  const text = cleanExtractedText(input.text)
  const buckets = new Map<Exclude<BrandKitSectionId, 'source' | 'readme'>, string[]>()
  for (const def of SECTION_DEFS) buckets.set(def.id, [])

  const lines = text.split('\n')
  let current: Exclude<BrandKitSectionId, 'source' | 'readme'> = 'overview'
  let sawAnyMatch = false
  let buffer: string[] = []

  const flush = () => {
    const chunk = buffer.join('\n').trim()
    if (chunk) buckets.get(current)!.push(chunk)
    buffer = []
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    const trimmed = line.trim()
    if (!trimmed) {
      buffer.push('')
      continue
    }

    if (isLikelyHeading(trimmed)) {
      const heading = normalizeHeading(trimmed)
      const matched = matchSection(heading)
      if (matched) {
        flush()
        current = matched.id
        sawAnyMatch = true
        continue
      }
    }

    buffer.push(line)
  }
  flush()

  if (!sawAnyMatch) {
    buckets.set('overview', [text])
  }

  const contentSections: BrandKitSection[] = SECTION_DEFS.map((def) => {
    const parts = buckets.get(def.id) ?? []
    const matched = parts.length > 0 && (sawAnyMatch || def.id === 'overview')
    return {
      id: def.id,
      title: def.title,
      filename: def.filename,
      matched,
      body: toMarkdownBody(def.title, parts.join('\n\n'), matched),
    }
  })

  const sourceSection: BrandKitSection = {
    id: 'source',
    title: 'Source Extract',
    filename: '99-source-extract.md',
    matched: true,
    body: toMarkdownBody(
      'Source Extract',
      `Extracted from \`${input.sourceName}\` (${input.pageCount} page${input.pageCount === 1 ? '' : 's'}).\n\n${text}`,
      true,
    ),
  }

  const name = brandLabel(input.sourceName, input.documentTitle)
  const readmeBody = [
    `# ${name} Brand Kit`,
    '',
    `Generated from \`${input.sourceName}\` on ${new Date().toISOString().slice(0, 10)}.`,
    '',
    '## Contents',
    '',
    ...contentSections.map(
      (s) => `- [${s.title}](./${s.filename})${s.matched ? '' : ' _(stub)_'}`,
    ),
    `- [Source Extract](./99-source-extract.md)`,
    '',
    '## How to use',
    '',
    '1. Skim each Markdown file and tighten wording for your team.',
    '2. Drop visual assets (logos, swatches) beside these files as needed.',
    '3. Keep `99-source-extract.md` as an audit trail of the PDF text.',
    '',
  ].join('\n')

  const readmeSection: BrandKitSection = {
    id: 'readme',
    title: 'README',
    filename: 'README.md',
    matched: true,
    body: readmeBody,
  }

  return {
    sourceName: input.sourceName,
    pageCount: input.pageCount,
    sections: [readmeSection, ...contentSections, sourceSection],
    generatedAt: new Date().toISOString(),
  }
}
