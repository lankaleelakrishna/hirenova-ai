// The Word (.docx) download: every template, every synthetic resume. Read back
// with the site's own DOCX extractor and compare with the content model.
import { describe, it, expect } from 'vitest'
import { TEMPLATES } from '../../lib/templates.js'
import { buildAtsResume, needsComplexScriptShaping } from '../../lib/atsResume.js'
import { generateAtsDocx } from '../../lib/atsDocx.js'
import { extractResumeText } from '../../lib/extractText.js'
import { RESUMES, byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { contains } from '../helpers/text.js'

function modelPieces(m) {
  const pieces = [m.name.toUpperCase(), m.title, ...m.contact]
  for (const s of m.sections) {
    if (s.type === 'paragraph') pieces.push(s.text)
    else if (s.type === 'skills') pieces.push(...s.grouped.map((g) => g.value), ...s.items)
    else pieces.push(...s.blocks.filter((b) => b.text).map((b) => b.text))
  }
  return pieces.filter(Boolean)
}

for (const t of TEMPLATES) {
  describe(`DOCX template ${t.id}`, () => {
    for (const r of RESUMES) {
      it(`${r.id}: complete, bullets kept, Unicode kept`, async () => {
        const model = buildAtsResume(toText(r), r.role)
        const buf = await generateAtsDocx(model, t.id)
        const text = await extractResumeText(new File([buf], 'out.docx'))
        expect(modelPieces(model).filter((p) => !contains(text, p))).toEqual([])
        const bullets = model.sections.flatMap((s) => s.blocks || []).filter((b) => b.kind === 'bullet').length
        expect(text.split('\n').filter((l) => l.startsWith('• ')).length).toBe(bullets)
      })
    }
  })
}

describe('complex scripts', () => {
  it('Telugu and Hindi survive in the DOCX exactly', async () => {
    const r = byId('indic-text')
    const buf = await generateAtsDocx(buildAtsResume(toText(r), r.role), 'modern')
    const text = await extractResumeText(new File([buf], 'out.docx'))
    expect(text).toContain('తెలుగు సాహిత్యం')
    expect(text).toContain('हिंदी में ग्राहकों की सहायता करता हूँ।')
  })
  it('the app knows when to recommend the Word version', () => {
    expect(needsComplexScriptShaping(toText(byId('indic-text')))).toBe(true)
    expect(needsComplexScriptShaping(toText(byId('java-developer')))).toBe(false)
    expect(needsComplexScriptShaping('Priya Śarma, ₹5 lakh')).toBe(false)
  })
})
