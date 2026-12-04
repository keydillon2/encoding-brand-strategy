#!/usr/bin/env node
/**
 * Smoke: PDF → brand-kit zip via local API (or direct lib if NEXT is up).
 *
 * Usage:
 *   node scripts/brand-kit-smoke.mjs [path/to.pdf] [out.zip]
 *
 * Defaults to HedgeServ blueprint if present on Dillon's machine.
 */

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const DEFAULT_PDF =
  '/Users/dillon/Documents/Career/PORTFOLIO FILES/03 - Images/HSFT/02_Source_Materials/HedgeServ_Blueprint_Approved.pdf'

const pdfPath = path.resolve(process.argv[2] || DEFAULT_PDF)
const outZip =
  process.argv[3] ||
  path.join(process.env.HOME || '.', 'Downloads', 'hedgeserv_blueprint_approved-brand-kit-cleanup-smoke.zip')

if (!fs.existsSync(pdfPath)) {
  console.error(`PDF not found: ${pdfPath}`)
  process.exit(1)
}

const port = process.env.BRAND_KIT_SMOKE_PORT || '3855'
const base = `http://127.0.0.1:${port}`

async function waitForServer(url, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 404) return
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`Server did not become ready at ${url}`)
}

async function main() {
  console.log(`PDF: ${pdfPath}`)
  console.log(`Out: ${outZip}`)

  const child = spawn(
    process.execPath,
    ['./node_modules/next/dist/bin/next', 'dev', '--port', port, '--hostname', '127.0.0.1'],
    {
      cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'),
      env: { ...process.env, BRAND_KIT_LLM_POLISH: process.env.BRAND_KIT_LLM_POLISH || '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )

  let logs = ''
  child.stdout.on('data', (d) => {
    logs += d.toString()
  })
  child.stderr.on('data', (d) => {
    logs += d.toString()
  })

  const kill = () => {
    try {
      child.kill('SIGTERM')
    } catch {
      // ignore
    }
  }
  process.on('exit', kill)
  process.on('SIGINT', () => {
    kill()
    process.exit(130)
  })

  try {
    await waitForServer(`${base}/brand-kit`)
    const form = new FormData()
    const bytes = fs.readFileSync(pdfPath)
    form.set('file', new Blob([bytes], { type: 'application/pdf' }), path.basename(pdfPath))

    const res = await fetch(`${base}/api/brand-kit`, { method: 'POST', body: form })
    if (!res.ok) {
      const err = await res.text()
      throw new Error(`API ${res.status}: ${err}`)
    }

    const buf = Buffer.from(await res.arrayBuffer())
    fs.mkdirSync(path.dirname(outZip), { recursive: true })
    fs.writeFileSync(outZip, buf)

    console.log(
      JSON.stringify(
        {
          ok: true,
          bytes: buf.length,
          pages: res.headers.get('X-Brand-Kit-Pages'),
          files: res.headers.get('X-Brand-Kit-Files'),
          cleanup: res.headers.get('X-Brand-Kit-Cleanup'),
          outZip,
        },
        null,
        2,
      ),
    )
  } finally {
    kill()
    // Give next a moment; dump tail on failure path
    if (logs.includes('Error')) {
      console.error(logs.slice(-2000))
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
