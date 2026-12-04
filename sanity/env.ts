export const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2026-12-01'

export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'development'

export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || ''

if (!projectId) {
  throw new Error('Missing NEXT_PUBLIC_SANITY_PROJECT_ID. Copy .env.example to .env.local and fill it in.')
}
