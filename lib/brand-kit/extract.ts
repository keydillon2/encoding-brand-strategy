import { PDFParse } from 'pdf-parse'

export type ExtractedPdf = {
  text: string
  pageCount: number
  title?: string
}

export async function extractPdfText(data: Uint8Array): Promise<ExtractedPdf> {
  const parser = new PDFParse({ data })
  try {
    const [textResult, infoResult] = await Promise.all([
      parser.getText(),
      parser.getInfo().catch(() => null),
    ])

    const text = (textResult.text ?? '').replace(/\u0000/g, '').trim()
    if (!text) {
      throw new Error('No extractable text found in this PDF. Try a text-based (not scanned) file.')
    }

    const pageCount =
      textResult.pages?.length ||
      infoResult?.total ||
      Math.max(1, (text.match(/\f/g) ?? []).length + 1)

    const title =
      typeof infoResult?.info === 'object' &&
      infoResult.info &&
      'Title' in infoResult.info &&
      typeof (infoResult.info as { Title?: unknown }).Title === 'string'
        ? (infoResult.info as { Title: string }).Title
        : undefined

    return { text, pageCount, title }
  } finally {
    await parser.destroy().catch(() => undefined)
  }
}
