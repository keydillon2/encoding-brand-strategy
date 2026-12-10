/**
 * Optional LLM polish for brand-kit Markdown sections.
 *
 * Enabled only when:
 *   BRAND_KIT_LLM_POLISH=1 (or true/yes)
 * AND a key is available (OPENAI_API_KEY, ANTHROPIC_API_KEY, or AI_GATEWAY_API_KEY).
 *
 * On any failure or missing config, returns the heuristic input unchanged.
 */

import { llmComplete, resolveLlmConfig, type LlmConfig } from './llm'
import type { BrandKitResult, BrandKitSection } from './types'

export type PolishMode = 'heuristic' | 'llm'

export type PolishResult = {
  kit: BrandKitResult
  mode: PolishMode
  reason?: string
}

const CONTENT_IDS = new Set(['overview', 'voice', 'messaging', 'visual', 'guidelines'])

export function llmPolishEnabled(): boolean {
  const flag = (process.env.BRAND_KIT_LLM_POLISH || '').trim().toLowerCase()
  return flag === '1' || flag === 'true' || flag === 'yes' || flag === 'on'
}

function activeConfig(): LlmConfig | null {
  return resolveLlmConfig()
}

/** Apply optional LLM polish; always safe to call. */
export async function polishBrandKit(kit: BrandKitResult): Promise<PolishResult> {
  if (!llmPolishEnabled()) {
    return { kit, mode: 'heuristic', reason: 'BRAND_KIT_LLM_POLISH not enabled' }
  }

  const config = activeConfig()
  if (!config) {
    return {
      kit,
      mode: 'heuristic',
      reason: 'LLM polish enabled but no OPENAI_API_KEY / ANTHROPIC_API_KEY / AI_GATEWAY_API_KEY',
    }
  }

  try {
    const sections: BrandKitSection[] = []
    for (const section of kit.sections) {
      if (!CONTENT_IDS.has(section.id) || !section.matched) {
        sections.push(section)
        continue
      }
      // Skip stubs
      if (section.body.includes('_No matching content found')) {
        sections.push(section)
        continue
      }
      const polished = await polishSectionBody(section, config)
      sections.push({ ...section, body: polished })
    }

    return {
      kit: { ...kit, sections },
      mode: 'llm',
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'LLM polish failed'
    return { kit, mode: 'heuristic', reason: message }
  }
}

async function polishSectionBody(
  section: BrandKitSection,
  config: NonNullable<ReturnType<typeof resolveLlmConfig>>,
): Promise<string> {
  const system = [
    'You clean brand-kit Markdown extracted from a PDF.',
    'Preserve factual content and wording; do not invent claims.',
    'Fix soft line wraps into proper paragraphs.',
    'Use Markdown: one # title (keep the given title), ## subheads, - bullets.',
    'Remove page numbers and slide chrome. No preamble or code fences.',
  ].join(' ')

  const user = [
    `Section title: ${section.title}`,
    'Rewrite the following Markdown so it is clean and readable:',
    '',
    section.body,
  ].join('\n')

  const text = await llmComplete(config, system, user, { temperature: 0.2 })
  return stripCodeFence(text)
}

function stripCodeFence(text: string): string {
  const trimmed = text.trim()
  const match = /^```(?:markdown|md)?\n([\s\S]*?)\n```$/i.exec(trimmed)
  return (match?.[1] ?? trimmed).trim() + '\n'
}
