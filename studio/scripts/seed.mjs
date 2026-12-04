import {createClient} from '@sanity/client'

const projectId = 'g0clfu2u'
const dataset = 'production'
const token = process.env.SANITY_AUTH_TOKEN

if (!token) {
  console.error('Missing SANITY_AUTH_TOKEN')
  process.exit(1)
}

const client = createClient({
  projectId,
  dataset,
  apiVersion: '2025-01-01',
  token,
  useCdn: false,
})

const block = (text) => ({
  _type: 'block',
  style: 'normal',
  markDefs: [],
  children: [{_type: 'span', text, marks: []}],
})

const docs = [
  {
    _id: 'author-dillon-key',
    _type: 'author',
    name: 'Dillon Key',
    slug: {_type: 'slug', current: 'dillon-key'},
    role: 'Brand strategist',
    bio: 'Helps teams encode sharper brand strategy into products, stories, and systems.',
  },
  {
    _id: 'category-strategy',
    _type: 'category',
    title: 'Strategy',
    slug: {_type: 'slug', current: 'strategy'},
    description: 'Positioning, narrative, and decision frameworks.',
  },
  {
    _id: 'category-systems',
    _type: 'category',
    title: 'Systems',
    slug: {_type: 'slug', current: 'systems'},
    description: 'Operating models that keep brand work durable.',
  },
  {
    _id: 'post-encoding-brand-strategy',
    _type: 'post',
    title: 'Encoding brand strategy',
    slug: {_type: 'slug', current: 'encoding-brand-strategy'},
    author: {_type: 'reference', _ref: 'author-dillon-key'},
    categories: [{_type: 'reference', _ref: 'category-strategy', _key: 'cat1'}],
    publishedAt: '2026-12-01T15:00:00.000Z',
    excerpt: 'Why strategy only works when it is encoded into the way a brand shows up every day.',
    body: [
      block(
        'Brand strategy fails quietly when it lives in a deck. Encoding means turning intent into language, rituals, and product decisions people can actually use.',
      ),
      block(
        'Start with a sharp point of view, then pressure-test it against real customer moments until the strategy becomes operational.',
      ),
    ],
  },
  {
    _id: 'post-from-positioning-to-proof',
    _type: 'post',
    title: 'From positioning to proof',
    slug: {_type: 'slug', current: 'from-positioning-to-proof'},
    author: {_type: 'reference', _ref: 'author-dillon-key'},
    categories: [
      {_type: 'reference', _ref: 'category-strategy', _key: 'cat1'},
      {_type: 'reference', _ref: 'category-systems', _key: 'cat2'},
    ],
    publishedAt: '2026-12-02T15:00:00.000Z',
    excerpt: 'A practical loop for turning a positioning statement into evidence customers can feel.',
    body: [
      block(
        'Positioning is a claim. Proof is the sequence of experiences that make the claim believable.',
      ),
      block(
        'Map the claim to one flagship offer, one signature story, and one measurable customer outcome.',
      ),
    ],
  },
  {
    _id: 'post-brand-operating-system',
    _type: 'post',
    title: 'A lightweight brand operating system',
    slug: {_type: 'slug', current: 'brand-operating-system'},
    author: {_type: 'reference', _ref: 'author-dillon-key'},
    categories: [{_type: 'reference', _ref: 'category-systems', _key: 'cat1'}],
    publishedAt: '2026-12-03T15:00:00.000Z',
    excerpt: 'Keep strategy alive with a small set of recurring rituals instead of a heavier process stack.',
    body: [
      block(
        'Most teams do not need more brand templates. They need a cadence that keeps the strategy current.',
      ),
      block(
        'Try a monthly narrative review, a quarterly offer audit, and a living glossary owned by whoever ships customer-facing work.',
      ),
    ],
  },
  {
    _id: 'post-naming-that-carries-weight',
    _type: 'post',
    title: 'Naming that carries weight',
    slug: {_type: 'slug', current: 'naming-that-carries-weight'},
    author: {_type: 'reference', _ref: 'author-dillon-key'},
    categories: [{_type: 'reference', _ref: 'category-strategy', _key: 'cat1'}],
    publishedAt: '2026-12-04T12:00:00.000Z',
    excerpt: 'Good names compress strategy. Weak names force every other touchpoint to over-explain.',
    body: [
      block(
        'A strong name should suggest a category, a stance, and a promise without requiring a paragraph of context.',
      ),
      block(
        'If the name cannot survive a plain-text sentence, it will struggle in product UI, search, and sales conversations.',
      ),
    ],
  },
]

const tx = client.transaction()
for (const doc of docs) {
  tx.createOrReplace(doc)
}

const result = await tx.commit()
console.log(`Seeded ${docs.length} documents:`)
for (const doc of docs) {
  console.log(`- ${doc._type}: ${doc._id}`)
}
console.log(`Transaction: ${result.transactionId}`)
