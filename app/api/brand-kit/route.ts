import {
  brandKitDownloadName,
  extractPdfText,
  packageBrandKitZip,
  structureBrandKit,
  writeBrandKitZip,
} from '@/lib/brand-kit'
import { composeAgentKit } from '@/lib/brand-kit/thoughts'
import { MAX_PDF_BYTES, MAX_PDF_LABEL } from '@/lib/brand-kit/limits'

export async function POST(request: Request) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ error: 'Expected multipart form data with a PDF file.' }, { status: 400 })
  }

  const file = form.get('file')
  if (!(file instanceof File)) {
    return Response.json({ error: 'Missing PDF file field `file`.' }, { status: 400 })
  }

  if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return Response.json({ error: 'Only PDF uploads are supported.' }, { status: 400 })
  }

  if (file.size <= 0) {
    return Response.json({ error: 'The uploaded file is empty.' }, { status: 400 })
  }

  if (file.size > MAX_PDF_BYTES) {
    return Response.json({ error: `PDF must be ${MAX_PDF_LABEL} or smaller.` }, { status: 413 })
  }

  try {
    const buffer = new Uint8Array(await file.arrayBuffer())
    const extracted = await extractPdfText(buffer)
    const structured = structureBrandKit({
      text: extracted.text,
      sourceName: file.name || 'brand.pdf',
      pageCount: extracted.pageCount,
      documentTitle: extracted.title,
    })
    const { kit, mode: cleanupMode } = await composeAgentKit(structured)
    const zipBytes = await packageBrandKitZip(kit)
    const filename = brandKitDownloadName(kit.sourceName)
    writeBrandKitZip(filename, zipBytes)

    return new Response(Buffer.from(zipBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Brand-Kit-Pages': String(kit.pageCount),
        'X-Brand-Kit-Files': String(kit.sections.length),
        'X-Brand-Kit-Cleanup': cleanupMode,
        'X-Brand-Kit-Dir': 'brand-kits',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to build brand kit.'
    return Response.json({ error: message }, { status: 422 })
  }
}
