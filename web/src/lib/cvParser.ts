import mammoth from 'mammoth'
import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

const MAX_CV_CHARS = 20_000

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export async function extractCvText(file: File) {
  const suffix = file.name.toLowerCase().split('.').pop() ?? ''
  let text = ''

  if (suffix === 'pdf' || file.type === 'application/pdf') {
    text = await extractPdfText(file)
  } else if (
    suffix === 'docx' ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    text = await extractDocxText(file)
  } else if (suffix === 'txt' || suffix === 'md' || file.type.startsWith('text/')) {
    text = await file.text()
  } else {
    throw new Error('Supported CV formats are PDF, DOCX, TXT, and MD.')
  }

  return normalizeText(text)
}

async function extractPdfText(file: File) {
  const data = await file.arrayBuffer()
  const pdf = await pdfjs.getDocument({ data }).promise
  const pages: string[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    pages.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean)
        .join(' '),
    )
  }

  return pages.join('\n\n')
}

async function extractDocxText(file: File) {
  const result = await mammoth.extractRawText({
    arrayBuffer: await file.arrayBuffer(),
  })
  return result.value
}

function normalizeText(text: string) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX_CV_CHARS)
}
