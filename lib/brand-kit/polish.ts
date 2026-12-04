/**
 * Optional LLM polish for brand-kit Markdown sections.
 *
 * Enabled only when:
 *   BRAND_KIT_LLM_POLISH=1 (or true/yes)
 * AND a key is available (OPENAI_API_KEY, ANTHROPIC_API_KEY, or AI_GATEWAY_API_KEY).
 *
 * On any failure or missing config, returns the heuristic input unchanged.
 */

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

function resolveLlmConfig():
  | { provider: 'openai-compatible'; apiKey: string; baseUrl: string; model: string }
  | { provider: 'anthropic'; apiKey: string; model: string }
  | null {
  const openai = process.env.OPENAI_API_KEY?.trim()
  const gateway = process.env.AI_GATEWAY_API_KEY?.trim()
  const anthropic = process.env.ANTHROPIC_API_KEY?.trim()
  const model =
    process.env.BRAND_KIT_LLM_MODEL?.trim() ||
    (anthropic && !openai && !gateway ? 'claude-haiku-4-5-20251001' : 'gpt-4o-mini')

  if (openai || gateway) {
    return {
      provider: 'openai-compatible',
      apiKey: (openai || gateway) as string,
      baseUrl: (
        process.env.BRAND_KIT_LLM_BASE_URL?.trim() ||
        (gateway ? 'https://ai-gateway.vercel.sh/v1' : 'https://api.openai.com/v1')
      ).replace(/\/$/, ''),
      model: process.env.BRAND_KIT_LLM_MODEL?.trim() || (gateway ? 'openai/gpt-4o-mini' : model),
    }
  }

  if (anthropic) {
    return {
      provider: 'anthropic',
      apiKey: anthropic,
      model,
    }
  }

  return null
}

/** Apply optional LLM polish; always safe to call. */
export async function polishBrandKit(kit: BrandKitResult): Promise<PolishResult> {
  if (!llmPolishEnabled()) {
    return { kit, mode: 'heuristic', reason: 'BRAND_KIT_LLM_POLISH not enabled' }
  }

  const config = resolveLlmConfig()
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

  if (config.provider === 'anthropic') {
    return anthropicComplete(config.apiKey, config.model, system, user)
  }
  return openaiCompatibleComplete(config.baseUrl, config.apiKey, config.model, system, user)
}

async function openaiCompatibleComplete(
  baseUrl: string,
  apiKey: string,
  model: string,
  system: string,
  user: string,
): Promise<string> {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`LLM HTTP ${res.status}: ${detail.slice(0, 200)}`)
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('LLM returned empty content')
  return stripCodeFence(content)
}

async function anthropicComplete(
  apiKey: string,
  model: string,
  system: string,
  user: string,
): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: 0.2,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Anthropic HTTP ${res.status}: ${detail.slice(0, 200)}`)
  }

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>
  }
  const text = data.content?.find((b) => b.type === 'text')?.text?.trim()
  if (!text) throw new Error('Anthropic returned empty content')
  return stripCodeFence(text)
}

function stripCodeFence(text: string): string {
  const trimmed = text.trim()
  const match = /^```(?:markdown|md)?\n([\s\S]*?)\n```$/i.exec(trimmed)
  return (match?.[1] ?? trimmed).trim() + '\n'
}
