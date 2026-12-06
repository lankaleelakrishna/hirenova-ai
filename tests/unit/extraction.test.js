// Regression tests for the document extraction fixes (risks A–E, file validation).
import { describe, it, expect } from 'vitest'
import { jsPDF } from 'jspdf'
import { Document, Packer, Paragraph, TextRun, Header } from 'docx'
import {
  extractResumeText, validateResumeFile, detectColumns, removeRunningHeaders,
  docxHtmlToText, readZipEntries, wordXmlParagraphs,
} from '../../lib/extractText.js'

const pdfFile = (doc, name = 'r.pdf') => new File([Buffer.from(doc.output('arraybuffer'))], name)

describe('file validation (content, not just the name)', () => {
  it('accepts a real PDF and a real DOCX', async () => {
    const doc = new jsPDF(); doc.text('Hello', 10, 10)
    expect(await validateResumeFile(pdfFile(doc))).toEqual({ ok: true })
    const docx = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Hi')] }] }))
    expect(await validateResumeFile(new File([docx], 'r.docx'))).toEqual({ ok: true })
  })
  it('rejects a text file renamed to .pdf', async () => {
    const r = await validateResumeFile(new File(['just some text'], 'resume.pdf'))
    expect(r.ok).toBe(false)
  })
  it('rejects a PDF renamed to .docx', async () => {
    const doc = new jsPDF(); doc.text('Hello', 10, 10)
    expect((await validateResumeFile(pdfFile(doc, 'r.docx'))).ok).toBe(false)
  })
  it('rejects an empty file, an unsupported type and an oversized file', async () => {
    expect((await validateResumeFile(new File([], 'r.pdf'))).ok).toBe(false)
    expect((await validateResumeFile(new File(['x'], 'r.doc'))).ok).toBe(false)
    const big = { name: 'r.pdf', size: 11 * 1024 * 1024, slice: () => new Blob(['%PDF-']) }
    expect((await validateResumeFile(big)).ok).toBe(false)
  })
})

describe('damaged and protected PDFs give a clear error', () => {
  it('corrupted PDF', async () => {
    const bytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(2000, 7)])
    await expect(extractResumeText(new File([bytes], 'bad.pdf'))).rejects.toThrow(/could not open this PDF/i)
  })
  it('password-protected PDF', async () => {
    const doc = new jsPDF({ encryption: { userPassword: 'secret', ownerPassword: 'owner', userPermissions: ['print'] } })
    doc.text('Private resume', 10, 10)
    await expect(extractResumeText(pdfFile(doc))).rejects.toThrow(/password/i)
  })
  it('corrupted DOCX', async () => {
    const bytes = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(500, 1)])
    await expect(extractResumeText(new File([bytes], 'bad.docx'))).rejects.toThrow(/could not open this Word file/i)
  })
})

describe('column detection', () => {
  const item = (x, y, w, str = 'text') => ({ x, y, w, str })
  it('does NOT split a single-column resume with right-aligned dates', () => {
    const items = []
    for (let i = 0; i < 30; i++) items.push(item(50, 800 - i * 14, i % 6 === 0 ? 300 : 480))
    for (let i = 0; i < 5; i++) items.push(item(480, 800 - i * 6 * 14, 60, '2019 - 2021'))
    expect(detectColumns(items, 595)).toBeNull()
  })
  it('detects a sidebar layout', () => {
    const items = [item(40, 810, 300, 'NAME')]
    for (let i = 0; i < 20; i++) items.push(item(40, 780 - i * 12.3, 150, 'side'))
    for (let i = 0; i < 25; i++) items.push(item(220, 780 - i * 13.7, 330, 'main'))
    const c = detectColumns(items, 595)
    expect(c).not.toBeNull()
    expect(c.gutter).toBeGreaterThan(190)
    expect(c.gutter).toBeLessThan(220)
  })
  it('does NOT treat a 4-column table as a page layout', () => {
    const items = []
    for (let r = 0; r < 8; r++) for (const x of [50, 180, 390, 450]) items.push(item(x, 700 - r * 18, 60))
    expect(detectColumns(items, 595)).toBeNull()
  })
})

describe('running headers and footers', () => {
  const rows = (...t) => t.map((text, i) => ({ y: 800 - i * 10, text }))
  it('removes repeated header lines and page numbers, keeps body text', () => {
    const pages = removeRunningHeaders([
      rows('Asha Rao - Resume', 'ASHA RAO', 'Experience', 'Built things', 'Page 1 of 2'),
      rows('Asha Rao - Resume', 'More experience', 'Education', 'Page 2 of 2'),
    ])
    expect(pages.flat().map((r) => r.text)).toEqual(['ASHA RAO', 'Experience', 'Built things', 'More experience', 'Education'])
  })
  it('keeps the name once when the name itself repeats at the top of each page', () => {
    const pages = removeRunningHeaders([rows('Asha Rao', 'Experience', 'x'), rows('Asha Rao', 'Education', 'y')])
    expect(pages.flat().map((r) => r.text)).toEqual(['Asha Rao', 'Experience', 'x', 'Education', 'y'])
  })
  it('leaves single-page documents untouched', () => {
    const p = [rows('Asha Rao', '1')]
    expect(removeRunningHeaders(p)).toBe(p)
  })
})

describe('DOCX structure', () => {
  it('keeps bullets (including nested lists) and table rows', () => {
    const html = '<h1>EXPERIENCE</h1><ul><li>Built APIs<ul><li>Node.js</li></ul></li><li>Led &amp; mentored 4 people</li></ul>' +
      '<table><tr><td><p>B.Tech</p></td><td><p>JNTU</p></td><td><p>2020</p></td></tr></table><p>Done</p>'
    expect(docxHtmlToText(html).split('\n')).toEqual(['EXPERIENCE', '• Built APIs', '• Node.js', '• Led & mentored 4 people', 'B.Tech | JNTU | 2020', 'Done'])
  })
  it('reads paragraphs from header XML', () => {
    const xml = '<w:hdr><w:p><w:r><w:t>ASHA RAO</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">asha@example.com | </w:t></w:r><w:r><w:t>+91 90000 00000</w:t></w:r></w:p></w:hdr>'
    expect(wordXmlParagraphs(xml)).toEqual(['ASHA RAO', 'asha@example.com | +91 90000 00000'])
  })
  it('zip reader finds the header part of a real DOCX', async () => {
    const doc = new Document({ sections: [{ headers: { default: new Header({ children: [new Paragraph({ children: [new TextRun('Header Name')] })] }) }, children: [new Paragraph('Body')] }] })
    const buf = await Packer.toBuffer(doc)
    const parts = await readZipEntries(buf, (n) => /^word\/header\d*\.xml$/.test(n))
    const xml = new TextDecoder().decode(Object.values(parts)[0])
    expect(wordXmlParagraphs(xml)).toContain('Header Name')
  })
})

describe('PDF punctuation spacing', () => {
  it('no space is inserted before closing punctuation that follows a font change', async () => {
    const doc = new jsPDF({ unit: 'pt' })
    doc.setFont('helvetica', 'bold'); doc.text('Telugu', 50, 50)
    const w = doc.getTextWidth('Telugu')
    doc.setFont('helvetica', 'normal'); doc.text(').', 50 + w + 3, 50)
    expect(await extractResumeText(pdfFile(doc))).toBe('Telugu).')
  })
})
