/**
 * Offline cleanup demo (no Next server): extract PDF → structure → write Markdown folder.
 *
 *   node --experimental-strip-types --experimental-transform-types \
 *     scripts/brand-kit-cleanup-demo.mts [pdf] [outDir]
 */
import fs from 'node:fs'
import path from 'node:path'
import { extractPdfText } from '../lib/brand-kit/extract'
import { structureBrandKit } from '../lib/brand-kit/structure'
import { polishBrandKit } from '../lib/brand-kit/polish'
import { packageBrandKitZip, brandKitDownloadName } from '../lib/brand-kit/zip'

const DEFAULT_PDF =
  '/Users/dillon/Documents/Career/PORTFOLIO FILES/03 - Images/HSFT/02_Source_Materials/HedgeServ_Blueprint_Approved.pdf'

const pdfPath = path.resolve(process.argv[2] || DEFAULT_PDF)
const outDir = path.resolve(
  process.argv[3] || path.join(process.cwd(), '.artifacts', 'brand-kit-cleanup-demo'),
)

async function main() {
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`PDF not found: ${pdfPath}`)
  }

  const data = new Uint8Array(fs.readFileSync(pdfPath))
  const extracted = await extractPdfText(data)
  const structured = structureBrandKit({
    text: extracted.text,
    sourceName: path.basename(pdfPath),
    pageCount: extracted.pageCount,
    documentTitle: extracted.title,
  })
  const { kit, mode, reason } = await polishBrandKit(structured)
  const zipBytes = await packageBrandKitZip(kit)

  fs.mkdirSync(outDir, { recursive: true })
  for (const section of kit.sections) {
    fs.writeFileSync(path.join(outDir, section.filename), section.body, 'utf8')
  }
  const zipPath = path.join(outDir, brandKitDownloadName(kit.sourceName))
  fs.writeFileSync(zipPath, zipBytes)

  const overview = kit.sections.find((s) => s.id === 'overview')?.body || ''
  const shortLines = overview.split('\n').filter((l) => l.trim() && l.trim().length < 40).length

  console.log(
    JSON.stringify(
      {
        pdfPath,
        outDir,
        zipPath,
        pages: kit.pageCount,
        files: kit.sections.length,
        cleanupMode: mode,
        polishReason: reason,
        cleanupStats: structured.cleanupStats,
        overviewShortLines: shortLines,
        overviewPreview: overview.split('\n').slice(0, 40).join('\n'),
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
