'use strict'

const { spawn } = require('node:child_process')
const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs')

const ROOT = path.join(__dirname, '..')
const DEFAULT_PORT = Number(process.env.BRAND_KIT_PORT || 3847)
const DEFAULT_PATH = '/brand-kit'

function appUrl(port = DEFAULT_PORT) {
  return `http://127.0.0.1:${port}${DEFAULT_PATH}`
}

function probe(port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: DEFAULT_PATH, timeout: 1500 },
      (res) => {
        res.resume()
        resolve(Boolean(res.statusCode && res.statusCode < 500))
      },
    )
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

async function waitForServer(port, { timeoutMs = 90_000 } = {}) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await probe(port)) return true
    await new Promise((r) => setTimeout(r, 400))
  }
  return false
}

/** Prefer a real Node binary in dev so macOS doesn’t show a second Electron Dock tile. */
/** pdfjs holds a large deck in memory. Give the local server room for a 300 MB PDF. */
function withPdfHeap(env) {
  const existing = env.NODE_OPTIONS || ''
  if (existing.includes('max-old-space-size')) return env
  return {
    ...env,
    NODE_OPTIONS: `${existing} --max-old-space-size=8192`.trim(),
  }
}

function resolveDevNodeBinary() {
  const candidates = [
    process.env.NODE_BINARY,
    '/opt/homebrew/bin/node',
    '/usr/local/bin/node',
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate
    } catch {
      /* ignore */
    }
  }
  return null
}

/**
 * Ensure a Next.js server is serving Brand Kit.
 * - Dev (unpackaged): spawn `next dev` with system Node when available.
 * - Packaged: Electron `utilityProcess` (no Dock icon) running standalone server.js.
 */
async function ensureServer() {
  const port = DEFAULT_PORT
  const { app } = require('electron')

  if (await probe(port)) {
    return { port, url: appUrl(port), child: null, reused: true }
  }

  let child = null

  if (!app.isPackaged) {
    const nextBin = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next')
    const nodeBin = resolveDevNodeBinary()
    const env = withPdfHeap({
      ...process.env,
      PORT: String(port),
      BROWSER: 'none',
      BRAND_KIT_DESKTOP: '1',
    })
    if (nodeBin) {
      child = spawn(nodeBin, [nextBin, 'dev', '--port', String(port)], {
        cwd: ROOT,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } else {
      // Fallback: Electron-as-Node (may briefly show a helper Dock tile on macOS).
      child = spawn(process.execPath, [nextBin, 'dev', '--port', String(port)], {
        cwd: ROOT,
        env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    }
  } else {
    const standaloneDir = path.join(process.resourcesPath, 'next')
    const serverJs = path.join(standaloneDir, 'server.js')
    if (!fs.existsSync(serverJs)) {
      throw new Error(
        `Packaged Next server missing at ${serverJs}. Rebuild with npm run desktop:dist.`,
      )
    }
    // Prefer a real Node binary (no Dock tile). utilityProcess.fork looked clean but
    // returned empty 500s on multipart PDF uploads; ELECTRON_RUN_AS_NODE is the fallback.
    const nodeBin = resolveDevNodeBinary()
    const env = withPdfHeap({
      ...process.env,
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      NODE_ENV: 'production',
    })
    if (nodeBin) {
      child = spawn(nodeBin, [serverJs], {
        cwd: standaloneDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } else {
      child = spawn(process.execPath, [serverJs], {
        cwd: standaloneDir,
        env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    }
  }

  let childExit = null
  const stderrChunks = []

  child.stdout?.on('data', (buf) => {
    process.stdout.write(`[next] ${buf}`)
  })
  child.stderr?.on('data', (buf) => {
    stderrChunks.push(Buffer.from(buf))
    process.stderr.write(`[next] ${buf}`)
  })
  child.on('exit', (code, signal) => {
    childExit = { code, signal }
    console.log(`[next] exited code=${code} signal=${signal}`)
  })

  const ready = await waitForServer(port, { timeoutMs: 30_000 })
  if (!ready) {
    try {
      child.kill()
    } catch {
      /* ignore */
    }
    const stderr = Buffer.concat(stderrChunks).toString('utf8').trim()
    const exitHint = childExit
      ? `Next process exited (code=${childExit.code}, signal=${childExit.signal}).`
      : `Next.js did not become ready on port ${port} within 30s.`
    throw new Error(stderr ? `${exitHint}\n\n${stderr}` : exitHint)
  }

  return { port, url: appUrl(port), child, reused: false }
}

module.exports = {
  DEFAULT_PORT,
  appUrl,
  ensureServer,
  waitForServer,
}
