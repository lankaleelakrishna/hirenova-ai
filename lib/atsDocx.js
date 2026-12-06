// Word (.docx) version of the converted resume.
//
// Same content model as the LaTeX version (buildAtsResume), same template
// colours, font family and heading style. Word and Google Docs shape complex
// scripts (Telugu, Hindi …) correctly, so this is always a safe alternative.
import { getTemplate, FONTS } from './templates'
import { buildAtsResume, findAddedContent } from './atsResume'
import { resumeFileName } from './atsLatex'

const hex = (rgb) => rgb.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()
const tint = (rgb, k = 0.88) => rgb.map((c) => Math.round(c + (255 - c) * k))
const NAME_PT = { Huge: 22, huge: 20, LARGE: 18, Large: 16 }

/**
 * @param {ReturnType<import('./atsResume').buildAtsResume>} resume
 * @param {string} templateId
 * @returns {Promise<Blob|Buffer>} a Blob in the browser, a Buffer in Node
 */
export async function generateAtsDocx(resume, templateId) {
  const d = await import('docx')
  const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, ShadingType, LevelFormat } = d
  const t = getTemplate(templateId)
  const accent = hex(t.accent)
  const font = (FONTS[t.fontKey] || FONTS.lmodern).word
  const bodyPt = t.bodyPt - 0.5
  const size = (pt) => Math.round(pt * 2) // docx sizes are half-points
  const align = t.align === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT
  const banner = t.header.startsWith('banner')
  const children = []
  const run = (text, opts = {}) => new TextRun({ text, font, size: size(bodyPt), ...opts })
  const bannerShade = banner ? { type: ShadingType.CLEAR, color: 'auto', fill: accent } : undefined
  const headColor = banner ? 'FFFFFF' : '464646'

  if (t.header === 'topline') children.push(new Paragraph({ spacing: { after: 120 }, border: { top: { style: BorderStyle.SINGLE, size: 24, color: accent, space: 1 } }, children: [] }))
  if (resume.name) {
    const name = t.heading === 'smallcaps' ? resume.name : resume.name.toUpperCase()
    children.push(new Paragraph({ alignment: align, shading: bannerShade, spacing: { after: 40 }, children: [run(name, { bold: true, size: size(NAME_PT[t.nameSize] || 20), color: banner ? 'FFFFFF' : accent })] }))
  }
  if (resume.title) children.push(new Paragraph({ alignment: align, shading: bannerShade, spacing: { after: 40 }, children: [run(resume.title, { size: size(bodyPt + 1), color: headColor })] }))
  if (resume.contact.length) {
    children.push(new Paragraph({
      alignment: align, shading: bannerShade, spacing: { after: 120 },
      border: t.header === 'center-rule' ? { bottom: { style: BorderStyle.SINGLE, size: 12, color: accent, space: 6 } } : undefined,
      children: [run(resume.contact.join('  |  '), { size: size(bodyPt - 1), color: headColor })],
    }))
  }

  const rule = (style, sz = 6) => ({ style, size: sz, color: accent, space: 2 })
  const heading = (title) => {
    const h = t.heading
    const filled = h === 'filled'
    return new Paragraph({
      alignment: h === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { before: 200, after: 80 },
      keepNext: true,
      border: h === 'double' ? { bottom: rule(BorderStyle.DOUBLE) }
        : h === 'ruleabove' ? { top: rule(BorderStyle.SINGLE, 8) }
        : h === 'bar' ? { left: { style: BorderStyle.SINGLE, size: 24, color: accent, space: 6 } }
        : ['rule', 'leader', 'center', 'underline'].includes(h) ? { bottom: rule(BorderStyle.SINGLE, h === 'underline' ? 12 : 6) }
        : undefined,
      shading: h === 'shaded' ? { type: ShadingType.CLEAR, color: 'auto', fill: hex(tint(t.accent)) } : filled ? { type: ShadingType.CLEAR, color: 'auto', fill: accent } : undefined,
      children: [run(h === 'smallcaps' ? title : title.toUpperCase(), { bold: h !== 'smallcaps', smallCaps: h === 'smallcaps', size: size(bodyPt + 1.5), color: filled ? 'FFFFFF' : accent })],
    })
  }

  for (const s of resume.sections) {
    children.push(heading(s.title))
    if (s.type === 'paragraph') children.push(new Paragraph({ spacing: { after: 80 }, children: [run(s.text)] }))
    else if (s.type === 'skills') {
      for (const g of s.grouped) children.push(new Paragraph({ spacing: { after: 40 }, children: [run(`${g.label}: `, { bold: true }), run(g.value)] }))
      if (s.items.length) children.push(new Paragraph({ spacing: { after: 80 }, children: [run((s.grouped.length ? 'Additional: ' : '') + s.items.join(', '))] }))
    } else {
      for (const b of s.blocks) {
        if (b.kind === 'gap') children.push(new Paragraph({ spacing: { after: 40 }, children: [] }))
        else if (b.kind === 'line') children.push(new Paragraph({ spacing: { before: 60, after: 20 }, keepNext: b.text.length < 90, children: [run(b.text, { bold: b.text.length < 90 })] }))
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
export async function downloadAtsDocx(rawText, jobRole = '', templateId, options = {}) {
  const resume = buildAtsResume(rawText, jobRole, options)
  if (findAddedContent(rawText, resume).length) throw new Error('We stopped the download because the converted resume contained words that are not in your resume. Please contact support.')
  const t = getTemplate(templateId)
  const blob = await generateAtsDocx(resume, t.id)
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: resumeFileName(resume, t.id, 'docx') })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return resume
}
