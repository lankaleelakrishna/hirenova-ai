// The Word (.docx) download: one template per layout (palettes only change the
// colour), every synthetic resume. Read back with the site's own DOCX
// extractor and compare with the content model.
import { describe, it, expect } from 'vitest'
import { TEMPLATES, LAYOUTS, DEFAULT_TEMPLATE } from '../../lib/templates.js'
import { buildAtsResume } from '../../lib/atsResume.js'
import { generateAtsLatex, latexEngine } from '../../lib/atsLatex.js'
import { generateAtsDocx } from '../../lib/atsDocx.js'
import { extractResumeText } from '../../lib/extractText.js'
import { RESUMES, byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { contains } from '../helpers/text.js'

function modelPieces(m) {
  const pieces = [m.name, m.title, ...m.contact]
  for (const s of m.sections) {
    if (s.type === 'paragraph') pieces.push(s.text)
    else if (s.type === 'skills') pieces.push(...s.grouped.map((g) => g.value), ...s.items)
    else pieces.push(...s.blocks.filter((b) => b.text).map((b) => b.text))
  }
  return pieces.filter(Boolean)
}

const ONE_PER_LAYOUT = LAYOUTS.map((l) => TEMPLATES.find((t) => t.layout === l.id))

for (const t of ONE_PER_LAYOUT) {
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
    const buf = await generateAtsDocx(buildAtsResume(toText(r), r.role), DEFAULT_TEMPLATE)
    const text = await extractResumeText(new File([buf], 'out.docx'))
    expect(text).toContain('తెలుగు సాహిత్యం')
    expect(text).toContain('हिंदी में ग्राहकों की सहायता करता हूँ।')
  })
  it('LaTeX uses pdfLaTeX for Latin text and LuaLaTeX (+ bundled Telugu font) otherwise', () => {
    const tex = (text) => generateAtsLatex(buildAtsResume(text, ''), DEFAULT_TEMPLATE)
    const indic = tex(toText(byId('indic-text')))
    expect(indic.engine).toBe('lualatex')
    expect(indic.fonts).toEqual(['NotoSansTelugu-Regular.ttf', 'NotoSansTelugu-Bold.ttf'])
    expect(tex(toText(byId('java-developer'))).engine).toBe('pdflatex')
    expect(latexEngine({ name: 'Priya Śarma', title: '', contact: [], sections: [] })).toBe('pdflatex')
    expect(latexEngine({ name: 'Priya', title: 'Budget ₹5 lakh', contact: [], sections: [] })).toBe('lualatex')
  })
})
