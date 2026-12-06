// Read resume text from a PDF, Word (.docx), LaTeX (.tex) or text file —
// entirely in the browser. Nothing is uploaded: the libraries run locally on
// the visitor's device.
import { loadScript, CDN } from './loadScript'
import { latexToText, looksLikeLatex } from './latexText'

export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_PDF_PAGES = 20

// ── file validation ──────────────────────────────────────────────────────────

export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.tex', '.txt']
// For <input accept>: extensions plus the MIME types some phones need.
export const ACCEPT_ATTR = '.pdf,.docx,.tex,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/x-tex,text/x-tex,text/plain'

/** Lower-case extension including the dot, e.g. ".pdf" ("" when there is none). */
export function extOf(file) {
  const m = (file?.name || '').toLowerCase().match(/\.[a-z0-9]+$/)
  return m ? m[0] : ''
}

export function isSupportedFile(file) {
  return SUPPORTED_EXTENSIONS.includes(extOf(file))
}

/** Length of the bytes up to the last complete UTF-8 character (a slice may cut one in half). */
function completeUtf8Length(b) {
  let i = b.length
  let cont = 0
  while (i > 0 && cont < 3 && (b[i - 1] & 0xc0) === 0x80) { i--; cont++ }
  if (i === 0) return b.length
  const lead = b[i - 1]
  if (lead < 0xc0) return b.length // ASCII or stray byte: let the decoder judge
  const need = lead >= 0xf0 ? 4 : lead >= 0xe0 ? 3 : 2
  return cont + 1 >= need ? b.length : i - 1
}

/**
 * Check the file's real content, not just its name: a PDF must contain the
 * "%PDF-" signature near the start, a DOCX must be a ZIP ("PK\x03\x04"), and
 * a .tex/.txt must be UTF-8 text.
 * @returns {Promise<{ ok: true } | { ok: false, error: string }>}
 */
export async function validateResumeFile(file) {
  if (!file) return { ok: false, error: 'Please choose a file.' }
  const ext = extOf(file)
  if (ext === '.doc') return { ok: false, error: 'Old Word .doc files are not supported — please save it as .docx or PDF.' }
  if (!isSupportedFile(file)) return { ok: false, error: 'Please upload a PDF, Word (.docx), LaTeX (.tex) or text (.txt) file.' }
  if (!file.size) return { ok: false, error: 'This file is empty.' }
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'File too large. Max 10 MB.' }
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer())
  if (ext === '.tex' || ext === '.txt') {
    const kind = ext === '.tex' ? 'LaTeX (.tex)' : 'text (.txt)'
    if (head.includes(0)) return { ok: false, error: `This is not a ${kind} file. Please upload the file itself, not a renamed PDF or Word document.` }
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(head.subarray(0, completeUtf8Length(head)))
    } catch {
      return { ok: false, error: 'This file is not UTF-8 text. Please save it with UTF-8 encoding and upload it again.' }
    }
    return { ok: true }
  }
  if (ext === '.pdf') {
    const s = String.fromCharCode(...head)
    if (!s.includes('%PDF-')) return { ok: false, error: 'This file is not a valid PDF. Please export your resume as PDF again, or upload a DOCX.' }
  } else if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04)) {
    return { ok: false, error: 'This file is not a valid Word (.docx) document. Old .doc files are not supported — please save it as .docx or PDF.' }
  }
  return { ok: true }
}

// ── PDF ──────────────────────────────────────────────────────────────────────

const CLOSING_PUNCT_RE = /^[.,;:!?)\]}%।॥]/

/** Join the pieces of one visual row into a line of text. */
function rowText(parts) {
  parts.sort((a, b) => a.x - b.x)
  let out = ''
  let lastEnd = null
  for (const part of parts) {
    const gap = lastEnd === null ? 0 : part.x - lastEnd
    if (lastEnd !== null && gap > 2 && !out.endsWith(' ') && !part.str.startsWith(' ') && !CLOSING_PUNCT_RE.test(part.str)) out += ' '
    out += part.str
    lastEnd = part.x + part.w
  }
  return out.replace(/\s+/g, ' ').trim()
}

/** Group text items into rows (same baseline), top to bottom. */
function toRows(items) {
  const rows = []
  for (const it of items) {
    let row = rows.find((r) => Math.abs(r.y - it.y) < 3)
    if (!row) { row = { y: it.y, parts: [] }; rows.push(row) }
    row.parts.push(it)
  }
  rows.sort((a, b) => b.y - a.y)
  return rows.map((r) => ({ y: r.y, text: rowText(r.parts) })).filter((r) => r.text)
}

/**
 * Detect a two-column layout: a vertical gutter that no text crosses over a
 * tall band of the page, with substantial text on both sides. Returns the
 * gutter x and the band [bottom, top] or null for single-column pages.
 * Right-aligned dates in a single-column resume do NOT count: the right side
 * must hold a real share of the text.
 */
export function detectColumns(items, pageWidth) {
  if (items.length < 12) return null
  const candidates = []
  for (let gx = pageWidth * 0.2; gx <= pageWidth * 0.8; gx += 2) {
    const crossing = items.filter((it) => it.x < gx - 1 && it.x + it.w > gx + 1)
    // Largest vertical band with no crossing text.
    const ys = [Infinity, ...crossing.map((it) => it.y).sort((a, b) => b - a), -Infinity]
    let band = null
    for (let i = 0; i < ys.length - 1; i++) {
      const top = ys[i], bottom = ys[i + 1]
      const inBand = items.filter((it) => it.y < top && it.y > bottom)
      if (!band || inBand.length > band.items.length) band = { top, bottom, items: inBand }
    }
    if (!band || band.items.length < items.length * 0.4) continue
    const left = band.items.filter((it) => it.x + it.w <= gx)
    const right = band.items.filter((it) => it.x >= gx)
    const rowsOf = (arr) => new Set(arr.map((it) => Math.round(it.y))).size
    if (rowsOf(left) < 5 || rowsOf(right) < 5) continue
    if (left.length < band.items.length * 0.2 || right.length < band.items.length * 0.2) continue
    // A table is not a two-column layout: its cells sit on the same rows.
    const rightRows = [...new Set(right.map((it) => it.y))]
    const leftRows = [...new Set(left.map((it) => it.y))]
    const aligned = leftRows.filter((y) => rightRows.some((ry) => Math.abs(ry - y) < 2)).length / leftRows.length
    if (aligned >= 0.8) continue
    candidates.push({ gx, balance: Math.min(left.length, right.length), top: band.top, bottom: band.bottom })
  }
  if (!candidates.length) return null
  // Several separate gutters means a table with 3+ columns, not a page layout.
  const clusters = candidates.filter((c, i) => i === 0 || c.gx - candidates[i - 1].gx > 2).length
  if (clusters > 1) return null
  // Best balance; among equally good gutters take the middle one.
  const max = Math.max(...candidates.map((c) => c.balance))
  const best = candidates.filter((c) => c.balance === max)
  const mid = best[Math.floor(best.length / 2)]
  return { gutter: mid.gx, top: mid.top, bottom: mid.bottom }
}

/** Rows of one page in reading order (column-aware). */
export function pageRows(items, pageWidth) {
  const cols = detectColumns(items, pageWidth)
  if (!cols) return toRows(items)
  const inBand = (it) => it.y < cols.top && it.y > cols.bottom
  const above = items.filter((it) => it.y >= cols.top)
  const below = items.filter((it) => it.y <= cols.bottom)
  const left = items.filter((it) => inBand(it) && it.x + it.w <= cols.gutter)
  const right = items.filter((it) => inBand(it) && it.x >= cols.gutter)
  return [...toRows(above), ...toRows(left), ...toRows(right), ...toRows(below)]
}

const PAGE_NUMBER_RE = /^(page\s*)?[-–(]?\s*\d{1,3}\s*[-–)]?(\s*(of|\/)\s*\d{1,3})?$/i
const looksLikeName = (t) => /^[\p{L}.' ]+$/u.test(t) && t.split(/\s+/).length <= 4

/**
 * Remove running headers/footers of multi-page PDFs: a line in the top or
 * bottom 2 rows that repeats on 2+ pages (digits ignored), or a bare page
 * number. A line that is just a person's name is kept once (it may be the
 * real name at the top of page 1).
 */
export function removeRunningHeaders(pages) {
  if (pages.length < 2) return pages
  const key = (t) => t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim()
  const zone = (rows) => [...rows.slice(0, 2), ...rows.slice(-2)]
  const seen = new Map()
  pages.forEach((rows, p) => new Set(zone(rows).map((r) => key(r.text))).forEach((k) => seen.set(k, (seen.get(k) || 0) + 1)))
  let keptName = false
  return pages.map((rows) => {
    const z = new Set(zone(rows))
    return rows.filter((r) => {
      if (!z.has(r)) return true
      if (PAGE_NUMBER_RE.test(r.text.trim())) return false
      if ((seen.get(key(r.text)) || 0) < 2) return true
      if (looksLikeName(r.text) && !keptName) { keptName = true; return true }
      return false
    })
  })
}

async function pdfToText(file) {
  await loadScript(CDN.pdfjs)
  const pdfjsLib = window.pdfjsLib
  pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker

  const data = new Uint8Array(await file.arrayBuffer())
  let pdf
  try {
    // isEvalSupported: false — mitigation for CVE-2024-4367 (malicious font code).
    pdf = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise
  } catch (e) {
    if (e?.name === 'PasswordException') throw new Error('This PDF is password-protected. Please remove the password or upload a DOCX.')
    throw new Error('We could not open this PDF. It may be damaged — please export it again or upload a DOCX.')
  }
  if (pdf.numPages > MAX_PDF_PAGES) throw new Error(`This PDF has ${pdf.numPages} pages. Resumes longer than ${MAX_PDF_PAGES} pages are not supported.`)

  const pages = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const width = page.getViewport({ scale: 1 }).width
    const content = await page.getTextContent()
    const items = content.items
      .filter((it) => it.str && it.str.trim())
      .map((it) => ({ x: it.transform[4], y: it.transform[5], w: it.width || 0, str: it.str }))
    pages.push(pageRows(items, width))
  }
  return removeRunningHeaders(pages).map((rows) => rows.map((r) => r.text).join('\n')).join('\n')
}

// ── DOCX ─────────────────────────────────────────────────────────────────────

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
  return ENTITIES[e.toLowerCase()] ?? m
})
const stripTags = (s) => decode(s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()

/**
 * Convert mammoth's HTML into resume text, keeping what raw-text extraction
 * loses: list items become "• " bullets and each table row stays on one line
 * (cells joined with " | ").
 */
export function docxHtmlToText(html) {
  const lines = []
  const re = /<(table)\b[\s\S]*?<\/table>|<li\b[^>]*>([\s\S]*?)<\/li>|<(p|h[1-6])\b[^>]*>([\s\S]*?)<\/\3>/gi
  let m
  while ((m = re.exec(html))) {
    if (m[1]) {
      for (const row of m[0].match(/<tr\b[\s\S]*?<\/tr>/gi) || []) {
        const cells = (row.match(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map(stripTags).filter(Boolean)
        if (cells.length) lines.push(cells.join(' | '))
      }
    } else if (m[2] !== undefined) {
      // Nested lists: only the item's own text, sub-items follow as their own matches.
      const own = stripTags(m[2].replace(/<(ul|ol)\b[\s\S]*$/i, ''))
      if (own) lines.push(`• ${own}`)
      const nested = m[2].match(/<(ul|ol)\b[\s\S]*$/i)
      if (nested) re.lastIndex = m.index + m[0].indexOf(nested[0])
    } else {
      const t = stripTags(m[4])
      lines.push(t)
    }
  }
  return lines.join('\n')
}

/** Minimal ZIP reader (DOCX is a ZIP) — returns { name → Uint8Array } for matching entries. */
export async function readZipEntries(buffer, wanted, maxBytes = 5 * 1024 * 1024) {
  const u8 = new Uint8Array(buffer)
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  let eocd = -1
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) return {}
  const count = dv.getUint16(eocd + 10, true)
  let p = dv.getUint32(eocd + 16, true)
  const out = {}
  for (let n = 0; n < count && p + 46 <= u8.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const method = dv.getUint16(p + 10, true)
    const compSize = dv.getUint32(p + 20, true)
    const size = dv.getUint32(p + 24, true)
    const nameLen = dv.getUint16(p + 28, true)
    const extraLen = dv.getUint16(p + 30, true)
    const commentLen = dv.getUint16(p + 32, true)
    const local = dv.getUint32(p + 42, true)
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen))
    p += 46 + nameLen + extraLen + commentLen
    if (!wanted(name) || size > maxBytes) continue
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true)
    const data = u8.subarray(start, start + compSize)
    if (method === 0) out[name] = data
    else if (method === 8 && typeof DecompressionStream !== 'undefined') {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
      if (bytes.length <= maxBytes) out[name] = bytes
    }
  }
  return out
}

/** Paragraph texts of a WordprocessingML part (header/footer XML). */
export function wordXmlParagraphs(xml) {
  return (xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [])
    .map((p) => decode((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join('')).replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

const CONTACT_RE = /@|\+?\d[\d\s-]{8,}\d|linkedin\.com|github\.com|https?:\/\//i

async function docxToText(file) {
  await loadScript(CDN.mammoth)
  const arrayBuffer = await file.arrayBuffer()
  let body
  try {
    const res = await window.mammoth.convertToHtml({ arrayBuffer })
    body = docxHtmlToText(res.value || '')
  } catch {
    throw new Error('We could not open this Word file. It may be damaged — please save it again or upload a PDF.')
  }
  // Word page headers/footers are not part of the body; mammoth ignores them.
  // People often put their name and contact details there, so read them too.
  let headerLines = []
  let footerLines = []
  try {
    const parts = await readZipEntries(arrayBuffer, (n) => /^word\/(header|footer)\d*\.xml$/.test(n))
    const dec = new TextDecoder()
    for (const name of Object.keys(parts).sort()) {
      const paras = wordXmlParagraphs(dec.decode(parts[name]))
      if (name.includes('header')) headerLines.push(...paras)
      else footerLines.push(...paras)
    }
  } catch {
    // Header/footer reading is best-effort; the body text is still used.
  }
  const inBody = new Set(body.split('\n').map((l) => l.trim().toLowerCase()))
  const fresh = (l) => !inBody.has(l.trim().toLowerCase()) && !PAGE_NUMBER_RE.test(l.trim())
  headerLines = [...new Set(headerLines)].filter(fresh)
  footerLines = [...new Set(footerLines)].filter((l) => fresh(l) && CONTACT_RE.test(l)) // only footer contact details
  // Footer contact details go to the top with the header, where readers and
  // the scorer expect them — not appended to whatever section came last.
  return [...headerLines, ...footerLines, body].filter(Boolean).join('\n')
}

// ── LaTeX / plain text ───────────────────────────────────────────────────────

async function textFileToText(file) {
  const text = new TextDecoder('utf-8').decode(await file.arrayBuffer()).replace(/^﻿/, '')
  return extOf(file) === '.tex' || looksLikeLatex(text) ? latexToText(text) : text
}

// ── entry point ──────────────────────────────────────────────────────────────

export async function extractResumeText(file) {
  const ext = extOf(file)
  const text = ext === '.docx' ? await docxToText(file)
    : ext === '.tex' || ext === '.txt' ? await textFileToText(file)
    : await pdfToText(file)
  return text.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim()
}
