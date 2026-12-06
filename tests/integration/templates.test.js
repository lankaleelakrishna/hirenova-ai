// Every LaTeX template × every synthetic resume: write the .tex with the
// site's real code, read it back with the site's real .tex upload path, and
// check it faithfully contains what the converter decided to write.
// (Whether the converter kept the ORIGINAL content is preservation.test.js;
// real pdfLaTeX compilation of every template is tests/latex/compile.test.js.)
import { describe, it, expect, afterAll } from 'vitest'
import { TEMPLATES } from '../../lib/templates.js'
import { RESUMES } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { convertAndExtract } from '../helpers/convert.js'
import { evidence } from '../helpers/io.js'
import { contains, norm } from '../helpers/text.js'

/** Every piece of text the converter put in its resume model. */
function modelPieces(m) {
  const pieces = [m.name, m.title, ...m.contact]
  for (const s of m.sections) {
    if (s.type === 'paragraph') pieces.push(s.text)
    else if (s.type === 'skills') pieces.push(...s.grouped.map((g) => `${g.label}: ${g.value}`), ...s.items)
    else pieces.push(...s.blocks.filter((b) => b.text).map((b) => b.text))
  }
  return pieces.filter(Boolean)
}

const table = {}
afterAll(() => evidence('templates-comparison.json', table))

for (const t of TEMPLATES) {
  describe(`template ${t.id}`, () => {
    for (const r of RESUMES) {
      it(`${r.id}: selectable text, complete, in order, no duplicates, Unicode kept`, async () => {
        const out = await convertAndExtract(toText(r), r.role, t.id)
        const lines = out.text.split('\n').map((l) => l.trim()).filter(Boolean)
        const headingOrder = out.model.sections.map((s) => s.title.toUpperCase())
        const positions = headingOrder.map((h) => lines.findIndex((l) => norm(l) === norm(h)))
        const missing = modelPieces(out.model).filter((p) => !contains(out.text, p))
        const seen = new Map()
        lines.forEach((l) => seen.set(norm(l), (seen.get(norm(l)) || 0) + 1))
        const duplicates = [...seen].filter(([l, n]) => n > 1 && l.length > 12).map(([l]) => l)
        const unicodeKept = r.id !== 'indic-text' || (out.text.includes('తెలుగు') && out.text.includes('हिंदी'))

        const row = (table[t.id] ||= { engines: [], chars: [], missing: 0, out_of_order: 0, duplicates: 0, unicode_lost: 0, resumes: 0 })
        row.resumes++; row.engines.push(out.engine); row.chars.push(out.text.length)
        row.missing += missing.length; row.duplicates += duplicates.length
        if (positions.some((pos, i) => pos < 0 || (i && pos < positions[i - 1]))) row.out_of_order++
        if (!unicodeKept) row.unicode_lost++

        expect({
          selectable: out.text.length > 100,
          missing,
          sectionsInOrder: positions.every((pos, i) => pos >= 0 && (!i || pos > positions[i - 1])),
          duplicates,
          unicodeKept,
        }).toEqual({ selectable: true, missing: [], sectionsInOrder: true, duplicates: [], unicodeKept: true })
      })
    }
  })
}
