'use strict'

/**
 * After `next build` with `output: 'standalone'`, assemble a packable Next
 * server tree for electron-builder extraResources.
 *
 * Writes to `desktop-pack/next` (not `.next/…`) so electron-builder's default
 * filters that drop `node_modules` / `.next` paths cannot strip the runtime.
 */

const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..', '..')
const standalone = path.join(root, '.next', 'standalone')
const staticSrc = path.join(root, '.next', 'static')
const publicSrc = path.join(root, 'public')
const packDir = path.join(root, 'desktop-pack', 'next')

function copyDir(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.cpSync(src, dest, { recursive: true })
}

if (!fs.existsSync(path.join(standalone, 'server.js'))) {
  console.error(
    'Missing .next/standalone/server.js. Run next build with output: "standalone" first.',
  )
  process.exit(1)
}

if (!fs.existsSync(path.join(standalone, 'node_modules', 'next'))) {
  console.error(
    'Missing .next/standalone/node_modules/next. Standalone output is incomplete.',
  )
  process.exit(1)
}

fs.rmSync(packDir, { recursive: true, force: true })
copyDir(standalone, packDir)
copyDir(staticSrc, path.join(packDir, '.next', 'static'))
if (fs.existsSync(publicSrc)) {
  copyDir(publicSrc, path.join(packDir, 'public'))
}

// pdfjs-dist worker is loaded dynamically; NFT may only ship pdf.mjs.
// Always mirror the full legacy/build tree (and package.json) into the pack.
const pdfjsRoot = path.join(root, 'node_modules', 'pdfjs-dist')
const pdfjsLegacyBuild = path.join(pdfjsRoot, 'legacy', 'build')
const packPdfjsBuild = path.join(packDir, 'node_modules', 'pdfjs-dist', 'legacy', 'build')
if (!fs.existsSync(path.join(pdfjsLegacyBuild, 'pdf.worker.mjs'))) {
  console.error('Missing pdfjs-dist legacy worker at', pdfjsLegacyBuild)
  process.exit(1)
}
fs.mkdirSync(packPdfjsBuild, { recursive: true })
fs.cpSync(pdfjsLegacyBuild, packPdfjsBuild, { recursive: true })
fs.mkdirSync(path.join(packDir, 'node_modules', 'pdfjs-dist'), { recursive: true })
fs.copyFileSync(
  path.join(pdfjsRoot, 'package.json'),
  path.join(packDir, 'node_modules', 'pdfjs-dist', 'package.json'),
)

const packedNext = path.join(packDir, 'node_modules', 'next')
const packedWorker = path.join(packPdfjsBuild, 'pdf.worker.mjs')
if (!fs.existsSync(packedNext)) {
  console.error('desktop-pack/next is missing node_modules/next after copy.')
  process.exit(1)
}
if (!fs.existsSync(packedWorker)) {
  console.error('desktop-pack/next is missing pdf.worker.mjs after copy.')
  process.exit(1)
}

console.log('Prepared packable Next server at', packDir)
console.log('pdfjs worker present:', packedWorker)
