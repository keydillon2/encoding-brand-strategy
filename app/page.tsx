import Link from 'next/link'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { client } from '@/sanity/lib/client'
import { PROJECTS_QUERY } from '@/sanity/lib/queries'

type Project = { _id: string; title: string; slug: string; summary?: string }

async function ProjectList() {
  await connection() // always read fresh content from Sanity
  const projects = await client.fetch<Project[]>(PROJECTS_QUERY)

  if (!projects.length) {
    return (
      <p className="text-zinc-500">
        No projects yet. Add one in the <Link className="underline" href="/studio">Studio</Link>.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-4">
      {projects.map((p) => (
        <li key={p._id} className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">{p.title}</h2>
          {p.summary ? <p className="mt-1 text-zinc-600 dark:text-zinc-400">{p.summary}</p> : null}
        </li>
      ))}
    </ul>
  )
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-16">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Encoding Brand Strategy</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          An open-source tool to design software and prototypes.
        </p>
        <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
          <Link className="underline underline-offset-4" href="/brand-kit">
            Brand Kit
          </Link>
          {' · '}
          <Link className="underline underline-offset-4" href="/studio">
            Studio
          </Link>
        </p>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading projects…</p>}>
        <ProjectList />
      </Suspense>
    </main>
  )
}
