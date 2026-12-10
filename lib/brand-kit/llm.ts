/**
 * Server-side call to a hosted model API.
 * The app does not ship a model. A key in the environment selects the provider.
 */

export type LlmConfig =
  | { provider: 'openai-compatible'; apiKey: string; baseUrl: string; model: string }
  | { provider: 'anthropic'; apiKey: string; model: string }

export function resolveLlmConfig(): LlmConfig | null {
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
    return { provider: 'anthropic', apiKey: anthropic, model }
  }

  return null
}

export async function llmComplete(
  config: LlmConfig,
  system: string,
  user: string,
  options: { temperature?: number; json?: boolean; maxTokens?: number } = {},
): Promise<string> {
  const temperature = options.temperature ?? 0
  const maxTokens = options.maxTokens ?? 4096
  if (config.provider === 'anthropic') {
    return anthropicComplete(config.apiKey, config.model, system, user, temperature, maxTokens)
  }
  return openaiComplete(
    config.baseUrl,
    config.apiKey,
    config.model,
    system,
    user,
    temperature,
    maxTokens,
    options.json === true,
  )
}

async function openaiComplete(
  baseUrl: string,
  apiKey: string,
  model: string,
  system: string,
  user: string,
  temperature: number,
  maxTokens: number,
  json: boolean,
): Promise<string> {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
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
  return content
}

async function anthropicComplete(
  apiKey: string,
  model: string,
  system: string,
  user: string,
  temperature: number,
  maxTokens: number,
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
      max_tokens: maxTokens,
      temperature,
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
  const text = data.content?.find((block) => block.type === 'text')?.text?.trim()
  if (!text) throw new Error('Anthropic returned empty content')
  return text
}
