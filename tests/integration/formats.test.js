// Risk E: the same resume through the 3 input routes (paste, PDF, DOCX).
// Compares extracted text and scores, and records WHY they differ.
import { describe, it, expect, afterAll } from 'vitest'
import { analyzeResume } from '../../lib/ats.js'
import { RESUMES } from '../fixtures/resumes.js'
import { fixture, hasFixture, extractFixture, evidence } from '../helpers/io.js'

const rows = []
afterAll(() => evidence('formats-comparison.json', rows))

for (const r of RESUMES.filter((x) => hasFixture(`${x.id}.pdf`))) {
  describe(`same resume, 3 routes: ${r.id}`, () => {
    it('paste, PDF and DOCX give the same ATS score', async () => {
      const texts = {
        paste: fixture(`${r.id}.txt`).toString('utf8').trim(),
        pdf: await extractFixture(`${r.id}.pdf`),
        docx: await extractFixture(`${r.id}.docx`),
      }
      const res = Object.fromEntries(Object.entries(texts).map(([k, t]) => [k, analyzeResume(t, r.role)]))
      const keys = Object.keys(res.paste.breakdown)
      const differing = keys.filter((k) => new Set(Object.values(res).map((a) => a.breakdown[k])).size > 1)
      rows.push({
        id: r.id,
        scores: Object.fromEntries(Object.entries(res).map(([k, a]) => [k, a.ats_score])),
        words: Object.fromEntries(Object.entries(res).map(([k, a]) => [k, a.readability.word_count])),
        differing_parts: Object.fromEntries(differing.map((k) => [k, Object.fromEntries(Object.entries(res).map(([f, a]) => [f, a.breakdown[k]]))])),
        bullet_chars: Object.fromEntries(Object.entries(texts).map(([k, t]) => [k, (t.match(/•/g) || []).length])),
      })
      expect(new Set(Object.values(res).map((a) => a.ats_score)).size).toBe(1)
    })
  })
}
