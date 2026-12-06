// Turns the structured synthetic resumes into the 3 input formats the site
// accepts (pasted text, PDF, DOCX) and into harder layout variations.
import { jsPDF } from 'jspdf'
import {
  Document, Packer, Paragraph, TextRun, Header, Footer, Table, TableRow, TableCell, WidthType,
} from 'docx'
import { STANDARD_HEADINGS } from './resumes.js'

const contactLine = (r) => [r.email, r.phone, r.location, ...(r.links || [])].filter(Boolean).join(' | ')
const expLine = (e) => `${e.title}, ${e.company}, ${e.location} (${e.dates})`
const eduLine = (e) => `${e.degree}, ${e.institution}, ${e.year}${e.score ? ` - ${e.score}` : ''}`

/** Logical lines of a single-column resume: [{ text, kind }] */
export function toBlocks(r, headings = STANDARD_HEADINGS) {
  const out = []
  const add = (text, kind = 'line') => out.push({ text, kind })
  add(r.name, 'name')
  if (r.title) add(r.title, 'title')
  add(contactLine(r), 'contact')
  if (r.summary) {
    if (r.summary.heading) add(r.summary.heading.toUpperCase(), 'heading')
    add(r.summary.text, 'para')
  }
  const section = (key, body) => { add(headings[key], 'heading'); body() }
  if (r.skills.length) section('skills', () => add(r.skills.join(', ')))
  if (r.experience.length) section('experience', () => r.experience.forEach((e) => { add(expLine(e), 'entry'); e.bullets.forEach((b) => add(b, 'bullet')) }))
  if (r.projects.length) section('projects', () => r.projects.forEach((p) => { add(p.name, 'entry'); p.bullets.forEach((b) => add(b, 'bullet')) }))
  if (r.education.length) section('education', () => r.education.forEach((e) => add(eduLine(e), 'entry')))
  if (r.certifications.length) section('certifications', () => r.certifications.forEach((c) => add(c, 'bullet')))
  if (r.achievements.length) section('achievements', () => r.achievements.forEach((a) => add(a, 'bullet')))
  if (r.languages.length) section('languages', () => add(r.languages.join(', ')))
  return out
}

/** Pasted text, the way a user would copy it from Word (bullets as "• "). */
export function toText(r, headings) {
  return toBlocks(r, headings).map((b) => (b.kind === 'bullet' ? `• ${b.text}` : b.text)).join('\n')
}

// ── PDF ──────────────────────────────────────────────────────────────────────

function pdfWriter(doc, { x = 50, width = 495, size = 10.5, top = 50, bottom = 50, onNewPage } = {}) {
  const H = doc.internal.pageSize.getHeight()
  const state = { y: top }
  const newPage = () => { doc.addPage(); state.y = top; onNewPage?.() }
  state.write = (text, { bold = false, sz = size, indent = 0, gap = 3, bullet = false } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(sz)
    const lh = sz * 1.3
    const lines = doc.splitTextToSize(text, width - indent - (bullet ? 12 : 0))
    lines.forEach((l, i) => {
      if (state.y + lh > H - bottom) newPage()
      if (bullet && i === 0) doc.text('•', x + indent, state.y + sz)
      doc.text(l, x + indent + (bullet ? 12 : 0), state.y + sz)
      state.y += lh
    })
    state.y += gap
  }
  return state
}

function writeBlocks(w, blocks) {
  for (const b of blocks) {
    if (b.kind === 'name') w.write(b.text.toUpperCase(), { bold: true, sz: 18 })
    else if (b.kind === 'heading') w.write(b.text, { bold: true, sz: 12, gap: 4 })
    else if (b.kind === 'entry') w.write(b.text, { bold: true })
    else if (b.kind === 'bullet') w.write(b.text, { bullet: true, gap: 1 })
    else w.write(b.text)
  }
}

const pdfBytes = (doc) => Buffer.from(doc.output('arraybuffer'))

export function toPdfSingle(r, headings) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  writeBlocks(pdfWriter(doc), toBlocks(r, headings))
  return pdfBytes(doc)
}

/** Sidebar layout: contact/skills/education/languages left, summary/experience right. */
export function toPdfTwoColumn(r) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const top = pdfWriter(doc, { x: 40, width: 515 })
  top.write(r.name.toUpperCase(), { bold: true, sz: 20 })
  if (r.title) top.write(r.title, { sz: 12 })
  const startY = top.y + 8
  const left = pdfWriter(doc, { x: 40, width: 160, size: 9.5 }); left.y = startY
  left.write('CONTACT', { bold: true, sz: 11 })
  ;[r.email, r.phone, r.location, ...r.links].filter(Boolean).forEach((c) => left.write(c, { gap: 1 }))
  left.write('SKILLS', { bold: true, sz: 11 })
  r.skills.forEach((s) => left.write(s, { gap: 1 }))
  left.write('EDUCATION', { bold: true, sz: 11 })
  r.education.forEach((e) => left.write(eduLine(e), { gap: 4 }))
  if (r.languages.length) { left.write('LANGUAGES', { bold: true, sz: 11 }); left.write(r.languages.join(', ')) }
  const right = pdfWriter(doc, { x: 220, width: 335 }); right.y = startY
  if (r.summary) { right.write('SUMMARY', { bold: true, sz: 11 }); right.write(r.summary.text) }
  right.write('WORK EXPERIENCE', { bold: true, sz: 11 })
  r.experience.forEach((e) => { right.write(expLine(e), { bold: true }); e.bullets.forEach((b) => right.write(b, { bullet: true, gap: 1 })) })
  if (r.certifications.length) { right.write('CERTIFICATIONS', { bold: true, sz: 11 }); r.certifications.forEach((c) => right.write(c, { bullet: true })) }
  return pdfBytes(doc)
}

/** Education and experience laid out as bordered tables. */
export function toPdfTables(r) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const w = pdfWriter(doc)
  w.write(r.name.toUpperCase(), { bold: true, sz: 18 })
  w.write(contactLine(r))
  if (r.summary) { w.write('SUMMARY', { bold: true, sz: 12 }); w.write(r.summary.text) }
  const table = (title, header, rows, colX) => {
    w.write(title, { bold: true, sz: 12, gap: 4 })
    const all = [header, ...rows]
    for (const [ri, row] of all.entries()) {
      const y0 = w.y
      doc.setFont('helvetica', ri === 0 ? 'bold' : 'normal'); doc.setFontSize(9.5)
      let h = 0
      row.forEach((cell, ci) => {
        const width = (colX[ci + 1] ?? 545) - colX[ci] - 8
        const lines = doc.splitTextToSize(cell || '', width)
        lines.forEach((l, li) => doc.text(l, colX[ci] + 4, y0 + 12 + li * 12))
        h = Math.max(h, lines.length * 12 + 6)
      })
      doc.setLineWidth(0.5)
      doc.rect(colX[0], y0, 545 - colX[0], h)
      colX.slice(1).forEach((cx) => doc.line(cx, y0, cx, y0 + h))
      w.y = y0 + h
    }
    w.y += 10
  }
  table('WORK EXPERIENCE', ['Role', 'Company', 'Dates'], r.experience.map((e) => [e.title, e.company, e.dates]), [50, 200, 400])
  r.experience.forEach((e) => { w.write(`${e.title} - ${e.company}`, { bold: true }); e.bullets.forEach((b) => w.write(b, { bullet: true, gap: 1 })) })
  table('EDUCATION', ['Qualification', 'Institution', 'Year', 'Score'], r.education.map((e) => [e.degree, e.institution, e.year, e.score]), [50, 180, 390, 450])
  w.write('SKILLS', { bold: true, sz: 12 }); w.write(r.skills.join(', '))
  return pdfBytes(doc)
}

/** Spread over several pages, with a running header and "Page n of N" footer. */
export function toPdfMultiPage(r) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const w = pdfWriter(doc, { top: 80, bottom: 80, size: 13 })
  writeBlocks({ write: (t, o = {}) => w.write(t, { ...o, gap: (o.gap ?? 3) + 32 }) }, toBlocks(r))
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    doc.text(`${r.name} - Resume`, 50, 40)
    doc.text('Confidential', 470, 40)
    doc.text(`Page ${p} of ${pages}`, 260, 810)
  }
  return pdfBytes(doc)
}

// ── DOCX ─────────────────────────────────────────────────────────────────────

const para = (text, bold = false) => new Paragraph({ children: [new TextRun({ text, bold })] })
const bulletPara = (text) => new Paragraph({ text, bullet: { level: 0 } })

function docxBody(blocks) {
  return blocks.map((b) => (b.kind === 'bullet' ? bulletPara(b.text) : para(b.text, ['name', 'heading', 'entry'].includes(b.kind))))
}

export async function toDocx(r, headings) {
  const doc = new Document({ sections: [{ children: docxBody(toBlocks(r, headings)) }] })
  return Packer.toBuffer(doc)
}

/** Name and contact details live in the Word page header; page number in footer. */
export async function toDocxHeaderFooter(r) {
  const body = toBlocks(r).filter((b) => !['name', 'title', 'contact'].includes(b.kind))
  const doc = new Document({
    sections: [{
      headers: { default: new Header({ children: [para(r.name.toUpperCase(), true), para(r.title || ''), para(contactLine(r))] }) },
      footers: { default: new Footer({ children: [para(`${r.name} - Page 1`)] }) },
      children: docxBody(body),
    }],
  })
  return Packer.toBuffer(doc)
}

/** Experience and education written as Word tables. */
export async function toDocxTables(r) {
  const cell = (t, bold) => new TableCell({ children: [para(t || '', bold)] })
  const tbl = (header, rows) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: header.map((h) => cell(h, true)) }), ...rows.map((row) => new TableRow({ children: row.map((c) => cell(c)) }))],
  })
  const children = [
    para(r.name.toUpperCase(), true), para(contactLine(r)),
    ...(r.summary ? [para('SUMMARY', true), para(r.summary.text)] : []),
    para('WORK EXPERIENCE', true),
    tbl(['Role', 'Company', 'Dates'], r.experience.map((e) => [e.title, e.company, e.dates])),
    ...r.experience.flatMap((e) => e.bullets.map(bulletPara)),
    para('EDUCATION', true),
    tbl(['Qualification', 'Institution', 'Year', 'Score'], r.education.map((e) => [e.degree, e.institution, e.year, e.score])),
    para('SKILLS', true), para(r.skills.join(', ')),
  ]
  return Packer.toBuffer(new Document({ sections: [{ children }] }))
}
