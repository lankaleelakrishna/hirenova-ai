// Word (.docx) version of the converted resume.
//
// Same content model as the PDF (buildAtsResume), same template colours and
// fonts. Word and Google Docs apply proper text shaping, so this is the
// reliable choice for Telugu, Hindi and other complex scripts.
import { getTemplate } from './templates'
import { buildAtsResume, findAddedContent } from './atsResume'

const WORD_FONT = { helvetica: 'Arial', times: 'Times New Roman', courier: 'Courier New' }
const hex = (rgb) => rgb.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()

/**
 * @param {ReturnType<import('./atsResume').buildAtsResume>} resume
 * @param {string} templateId
 * @returns {Promise<Blob|Buffer>} a Blob in the browser, a Buffer in Node
 */
export async function generateAtsDocx(resume, templateId = 'classic') {
  const d = await import('docx')
  const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, ShadingType, LevelFormat } = d
  const t = getTemplate(templateId)
  const accent = hex(t.accent)
  const font = WORD_FONT[t.font] || 'Calibri'
  const size = (pt) => Math.round(pt * 2) // docx sizes are half-points
  const align = t.align === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT
  const children = []
  const run = (text, opts = {}) => new TextRun({ text, font, size: size(t.bodySize), ...opts })

  if (resume.name) children.push(new Paragraph({ alignment: align, spacing: { after: 40 }, children: [run(resume.name.toUpperCase(), { bold: true, size: size(t.nameSize), color: accent })] }))
  if (resume.title) children.push(new Paragraph({ alignment: align, spacing: { after: 40 }, children: [run(resume.title, { size: size(t.bodySize + 1), color: '464646' })] }))
  if (resume.contact.length) children.push(new Paragraph({ alignment: align, spacing: { after: 120 }, children: [run(resume.contact.join('  |  '), { size: size(t.bodySize - 1), color: '464646' })] }))

  const heading = (title) => new Paragraph({
    alignment: t.heading === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
    spacing: { before: 200, after: 80 },
    keepNext: true,
    border: ['plain', 'bar'].includes(t.heading) ? undefined : { bottom: { style: t.heading === 'double' ? BorderStyle.DOUBLE : BorderStyle.SINGLE, size: 6, color: accent, space: 2 } },
    shading: t.heading === 'shaded' ? { type: ShadingType.CLEAR, color: 'auto', fill: hex(t.accent.map((c) => Math.round(c + (255 - c) * 0.88))) } : undefined,
    children: [run(title.toUpperCase(), { bold: true, size: size(t.bodySize + 1), color: accent })],
  })

  for (const s of resume.sections) {
    children.push(heading(s.title))
    if (s.type === 'paragraph') children.push(new Paragraph({ spacing: { after: 80 }, children: [run(s.text)] }))
    else if (s.type === 'skills') {
      for (const g of s.grouped) children.push(new Paragraph({ spacing: { after: 40 }, children: [run(`${g.label}: `, { bold: true }), run(g.value)] }))
      if (s.items.length) children.push(new Paragraph({ spacing: { after: 80 }, children: [run((s.grouped.length ? 'Additional: ' : '') + s.items.join(', '))] }))
    } else {
      for (const b of s.blocks) {
        if (b.kind === 'gap') children.push(new Paragraph({ spacing: { after: 40 }, children: [] }))
        else if (b.kind === 'line') children.push(new Paragraph({ spacing: { before: 60, after: 20 }, keepNext: true, children: [run(b.text, { bold: b.text.length < 90 })] }))
        else children.push(new Paragraph({ numbering: { reference: 'hn-bullets', level: 0 }, spacing: { after: 20 }, children: [run(b.text)] }))
      }
    }
  }

  const doc = new Document({
    creator: 'HireNova AI',
    title: `${resume.name || 'Resume'} - Resume`,
    numbering: { config: [{ reference: 'hn-bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
    sections: [{ properties: { page: { margin: { top: 960, bottom: 960, left: 960, right: 960 } } }, children }],
  })
  return typeof window !== 'undefined' && typeof window.document !== 'undefined' ? Packer.toBlob(doc) : Packer.toBuffer(doc)
}

/** Browser: build, integrity-check and save the Word version. */
export async function downloadAtsDocx(rawText, jobRole = '', templateId = 'classic', options = {}) {
  const resume = buildAtsResume(rawText, jobRole, options)
  if (findAddedContent(rawText, resume).length) throw new Error('We stopped the download because the converted resume contained words that are not in your resume. Please contact support.')
  const t = getTemplate(templateId)
  const blob = await generateAtsDocx(resume, t.id)
  const safe = (resume.name || 'Resume').replace(/[^\p{L}\p{N} ]/gu, '').trim().replace(/\s+/g, '_') || 'Resume'
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: `${safe}_ATS_Resume_${t.id}.docx` })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return resume
}
