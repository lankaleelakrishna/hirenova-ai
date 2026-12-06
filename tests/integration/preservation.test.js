// Content preservation: ORIGINAL resume vs the CONVERTED PDF the buyer gets.
// Ground truth is the structured synthetic resume, so every fact the person
// wrote can be checked individually. A higher score is NOT a pass criterion.
import { describe, it, expect, afterAll } from 'vitest'
import { analyzeResume } from '../../lib/ats.js'
import { RESUMES } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { convertAndExtract } from '../helpers/convert.js'
import { evidence } from '../helpers/io.js'
import { contains, norm } from '../helpers/text.js'

function facts(r) {
  const f = []
  const add = (kind, value) => value && f.push({ kind, value })
  add('name', r.name); add('email', r.email); add('phone', r.phone)
  if (r.summary) add('summary', r.summary.text)
  ;[...new Map(r.skills.map((s) => [s.toLowerCase(), s])).values()].forEach((s) => add('skill', s))
  for (const e of r.experience) {
    add('job title', e.title); add('company', e.company); add('dates', e.dates)
    e.bullets.forEach((b) => add('bullet', b))
  }
  for (const p of r.projects) { add('project', p.name); p.bullets.forEach((b) => add('bullet', b)) }
  for (const e of r.education) { add('degree', e.degree); add('institution', e.institution); add('year', e.year); add('score', e.score) }
  r.certifications.forEach((c) => add('certification', c))
  r.languages.forEach((l) => add('language', l))
  r.achievements.forEach((a) => add('achievement', a))
  return f
}

const report = []
afterAll(() => evidence('preservation.json', report))

for (const r of RESUMES) {
  describe(`preservation: ${r.id}`, () => {
    let out, missing, reworded, fabricated, numbersChanged, scores
    it('converts and reads back', async () => {
      const original = toText(r)
      out = await convertAndExtract(original, r.role)
      missing = []; reworded = []
      for (const fct of facts(r)) {
        if (contains(out.text, fct.value)) continue
        // Bullet still there but its opening words were rewritten?
        const words = fct.value.split(' ')
        const tail = [2, 3].map((n) => words.slice(n).join(' ')).find((t) => t.length > 15 && contains(out.text, t))
        if (fct.kind === 'bullet' && tail) {
          const line = out.text.split('\n').find((l) => contains(l, tail.split(' ').slice(0, 4).join(' '))) || ''
          reworded.push({ before: fct.value, after: line.replace(/^-\s*/, '') })
        } else missing.push(fct)
      }
      fabricated = []
      const summary = out.model.sections.find((s) => s.key === 'summary')
      if (summary && !r.summary) fabricated.push({ kind: 'summary written by converter', value: summary.text })
      const skillSec = out.model.sections.find((s) => s.key === 'skills')
      const originalSkills = new Set(r.skills.map((s) => s.toLowerCase()))
      for (const s of skillSec?.items || []) {
        if (!originalSkills.has(s.toLowerCase())) {
          fabricated.push({ kind: contains(original, s) ? 'skill added (word appears elsewhere in resume)' : 'skill added (not in resume at all)', value: s })
        }
      }
      const nums = (t) => (t.match(/\d[\d,.]*\d|\d/g) || []).map((n) => n.replace(/,/g, ''))
      const convNums = new Set(nums(out.text))
      numbersChanged = [...new Set(nums(original))].filter((n) => !convNums.has(n))
      scores = { original: analyzeResume(original, r.role).ats_score, converted: analyzeResume(out.text, r.role).ats_score }
      report.push({ id: r.id, facts: facts(r).length, missing, reworded, fabricated, numbers_missing: numbersChanged, scores })
      expect(out.text.length).toBeGreaterThan(100)
    })
    it('no fact from the original is missing', () => expect(missing).toEqual([]))
    it('no number from the original is missing', () => expect(numbersChanged).toEqual([]))
    it('nothing is added that the candidate did not write', () => expect(fabricated).toEqual([]))
  })
}
