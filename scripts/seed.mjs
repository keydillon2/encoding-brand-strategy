// Seeds one example `project` into the development dataset.
// Usage: node --env-file=.env.local scripts/seed.mjs
import { createClient } from '@sanity/client'

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
const token = process.env.SANITY_API_WRITE_TOKEN
const dataset = 'development' // never seed production from this script

if (!projectId || !token) {
  console.error('Set NEXT_PUBLIC_SANITY_PROJECT_ID and SANITY_API_WRITE_TOKEN in .env.local')
  process.exit(1)
}

const client = createClient({ projectId, dataset, token, apiVersion: '2026-12-01', useCdn: false })

const doc = {
  _id: 'project-hello-world',
  _type: 'project',
  title: 'Hello, Encoding Brand Strategy',
  slug: { _type: 'slug', current: 'hello-encoding-brand-strategy' },
  summary: 'A first project seeded into the development dataset to test the loop.',
}

const result = await client.createOrReplace(doc)
console.log(`Seeded ${result._id} into ${dataset}`)
