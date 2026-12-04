'use strict'

/**
 * npm's allow-scripts gate (and extract-zip quirks) can leave Electron without
 * path.txt / a complete dist/. This helper finishes the install from cache or
 * by re-running electron's installer, then verifying the binary exists.
 */

const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const electronRoot = path.join(__dirname, '..', '..', 'node_modules', 'electron')
const dist = path.join(electronRoot, 'dist')
const pathTxt = path.join(electronRoot, 'path.txt')
const platformPath = 'Electron.app/Contents/MacOS/Electron'
const binary = path.join(dist, platformPath)

function ok() {
  return fs.existsSync(binary) && fs.statSync(binary).size > 0 && fs.existsSync(pathTxt)
}

if (ok()) {
  process.exit(0)
}

console.log('[ensure-electron] repairing Electron install…')

const installJs = path.join(electronRoot, 'install.js')
if (fs.existsSync(installJs)) {
  spawnSync(process.execPath, [installJs], { stdio: 'inherit', env: process.env })
}

if (!ok()) {
  // Fallback: unzip from electron's cache if present (macOS).
  const cacheRoot = path.join(os.homedir(), 'Library', 'Caches', 'electron')
  let zip = null
  if (fs.existsSync(cacheRoot)) {
    for (const hash of fs.readdirSync(cacheRoot)) {
      const candidate = path.join(cacheRoot, hash, 'electron-v39.2.3-darwin-arm64.zip')
      if (fs.existsSync(candidate)) {
        zip = candidate
        break
      }
    }
  }
  if (zip) {
    fs.rmSync(dist, { recursive: true, force: true })
    fs.mkdirSync(dist, { recursive: true })
    const unzip = spawnSync('unzip', ['-q', zip, '-d', dist], { stdio: 'inherit' })
    if (unzip.status === 0) {
      fs.writeFileSync(pathTxt, platformPath)
      fs.writeFileSync(path.join(dist, 'version'), '39.2.3')
    }
  }
}

if (!ok()) {
  console.error(
    '[ensure-electron] Electron binary still missing. Run: npm approve-scripts electron && npm rebuild electron',
  )
  process.exit(1)
}

console.log('[ensure-electron] Electron ready at', binary)
