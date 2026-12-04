import { cleanupExtractedText, formatSectionMarkdown } from './cleanup'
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
      /\b(overview|about|introduction|intro|purpose|mission|vision|brand story|who we are|company|background|discovery|job to be done|audiences?|perception|blueprint|what it is|what it isn.?t)\b/i,
  },
  {
    id: 'voice',
    title: 'Voice & Tone',
    filename: '02-voice-and-tone.md',
    keywords:
      /\b(voice|tone|personality|writing style|language|verbal|how we sound|bringing this to life|assured|present)\b/i,
  },
  {
    id: 'messaging',
    title: 'Messaging',
    filename: '03-messaging.md',
    keywords:
      /\b(messaging|message|tagline|positioning|value proposition|elevator|pillars?|narrative|proof points?|reasons to believe|friction[- ]free)\b/i,
  },
  {
    id: 'visual',
    title: 'Visual Identity',
    filename: '04-visual-identity.md',
    keywords:
      /\b(visual(?:\s+identity)?|logo|color|colour|palette|typography|typeface|font|imagery|iconography|photography|brand templates?)\b/i,
  },
  {
    id: 'guidelines',
    title: 'Guidelines',
    filename: '05-guidelines.md',
    keywords:
      /\b(guidelines?|usage|application|do'?s and don'?ts|rules?|standards?|best practices?|clear\s*space|minimum size)\b/i,
  },
]

function isLikelyHeading(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed || trimmed.length > 90) return false
  // Numbered / bulleted rows are content, not section switches
  if (/^(?:[+\-•●▪◦*]|\d+[.)])\s+/.test(trimmed)) return false
  if (/^##\s+/.test(trimmed)) return true
  if (/[.!?]$/.test(trimmed) && trimmed.split(/\s+/).length > 8) return false
  if (/^(#{1,6}\s+|chapter\s+\d+|section\s+\d+)/i.test(trimmed)) return true
  if (trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed) && trimmed.length >= 3) {
    return true
  }
  const words = trimmed.replace(/:$/, '').split(/\s+/)
  if (
    words.length <= 8 &&
    words.every((w) => /^[A-Z0-9#]/.test(w) || /^(and|of|the|for|to|in|a|an|&|x)$/i.test(w))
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

function brandLabel(sourceName: string, documentTitle?: string): string {
  return (
    documentTitle?.trim() ||
    sourceName.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim() ||
    'Brand'
  )
}

export type StructureOptions = {
  text: string
  sourceName: string
  pageCount: number
  documentTitle?: string
}

export function structureBrandKit(input: StructureOptions): BrandKitResult & {
  cleanupStats?: ReturnType<typeof cleanupExtractedText>['stats']
} {
  const { text, stats: cleanupStats } = cleanupExtractedText(input.text)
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

    // Headings may already be "## Foo" after cleanup formatting of raw text —
    // structure runs on cleaned prose (not yet section-formatted), so detect both.
    const headingCandidate = trimmed.replace(/^##\s+/, '')
    if (isLikelyHeading(trimmed) || isLikelyHeading(headingCandidate)) {
      const heading = normalizeHeading(headingCandidate)
      const matched = matchSection(heading)
      if (matched) {
        flush()
        current = matched.id
        sawAnyMatch = true
        // Keep the heading inside the section for context
        buffer.push(`## ${heading}`)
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
      body: formatSectionMarkdown(def.title, parts.join('\n\n'), matched),
    }
  })

  const sourceSection: BrandKitSection = {
    id: 'source',
    title: 'Source Extract',
    filename: '99-source-extract.md',
    matched: true,
    body: formatSectionMarkdown(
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
    '3. Keep `99-source-extract.md` as an audit trail of the cleaned PDF text.',
    '',
    '## Cleanup',
    '',
    'Text was normalized with a local heuristic pipeline (soft-wrap reflow, page-marker removal, section formatting).',
    'Optional LLM polish: set `BRAND_KIT_LLM_POLISH=1` plus `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `AI_GATEWAY_API_KEY`.',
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
    cleanupStats,
  }
}
