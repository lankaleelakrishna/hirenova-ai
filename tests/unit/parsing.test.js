// Parsing accuracy: does lib/ats.js parseResume() put each piece of a resume
// in the right place? Every synthetic resume is tested through all 3 input
// routes the site offers: pasted text, PDF upload and DOCX upload.
//
// Expectations describe CORRECT behaviour. A failing test is a finding.
import { describe, it, expect, beforeAll } from 'vitest'
import { parseResume, joinWrapped } from '../../lib/ats.js'
import { RESUMES } from '../fixtures/resumes.js'
import { fixture, hasFixture, extractFixture } from '../helpers/io.js'
import { contains, sectionText, whereIs } from '../helpers/text.js'

const FORMATS = ['txt', 'pdf', 'docx']

async function inputText(id, format) {
  if (format === 'txt') return fixture(`${id}.txt`).toString('utf8').trim() // "Paste Text" route
  return extractFixture(`${id}.${format}`)
}

for (const r of RESUMES) {
  for (const format of FORMATS) {
    const available = hasFixture(`${r.id}.${format}`)
    describe.skipIf(!available)(`parse ${r.id} [${format}]`, () => {
      let p
      beforeAll(async () => { p = parseResume(await inputText(r.id, format)) })

      it('full name', () => expect(p.name.toLowerCase()).toBe(r.name.toLowerCase()))
      it('email', () => expect(p.contact.email).toBe(r.email))
      it('phone', () => expect(p.contact.phone.replace(/\D/g, '')).toBe(r.phone.replace(/\D/g, '')))

      if (r.summary) {
        it('summary recognised as a summary section', () => expect(whereIs(p, r.summary.text.slice(0, 60))).toBe('summary'))
      }
      if (r.skills.length) {
        it('every skill inside the skills section', () => {
          const missing = [...new Set(r.skills)].filter((s) => !contains(sectionText(p, 'skills'), s))
          expect(missing).toEqual([])
        })
      }
      for (const e of r.experience) {
        it(`experience "${e.company}": company, title and dates in experience section`, () => {
          const t = sectionText(p, 'experience')
          expect({ company: contains(t, e.company), title: contains(t, e.title), dates: contains(t, e.dates) })
            .toEqual({ company: true, title: true, dates: true })
        })
        it(`experience "${e.company}": every bullet in experience section`, () => {
          const missing = e.bullets.filter((b) => !contains(sectionText(p, 'experience'), b))
          expect(missing).toEqual([])
        })
      }
      for (const pr of r.projects) {
        it(`project "${pr.name.split(' - ')[0]}" in projects section`, () => expect(whereIs(p, pr.name.split(' - ')[0])).toBe('projects'))
      }
      if (r.education.length) {
        it('every education entry (degree, institution, year, score) in education section', () => {
          const t = sectionText(p, 'education')
          const missing = r.education.flatMap((e) => [e.degree, e.institution, e.year, e.score].filter(Boolean).filter((v) => !contains(t, v)))
          expect(missing).toEqual([])
        })
        it(`education entries stay separate (${r.education.length} entries)`, () => {
          const lines = joinWrapped(p.sections.find((s) => s.key === 'education')?.lines || []).filter(Boolean)
          expect(lines.length).toBe(r.education.length)
        })
      }
      if (r.certifications.length) {
        it('certifications in certifications section', () => {
          const missing = r.certifications.filter((c) => !contains(sectionText(p, 'certifications'), c))
          expect(missing).toEqual([])
        })
      }
      if (r.languages.length) {
        it('languages in languages section', () => {
          const missing = r.languages.filter((l) => !contains(sectionText(p, 'languages'), l))
          expect(missing).toEqual([])
        })
      }
      if (r.achievements.length) {
        it('achievements in achievements section', () => {
          const missing = r.achievements.filter((a) => !contains(sectionText(p, 'achievements'), a))
          expect(missing).toEqual([])
        })
      }
      it('sections found in the original order', () => {
        const expected = [
          // An objective without a heading is recognised as the summary too (finding P1).
          r.summary ? 'summary' : null, r.skills.length && 'skills', r.experience.length && 'experience',
          r.projects.length && 'projects', r.education.length && 'education', r.certifications.length && 'certifications',
          r.achievements.length && 'achievements', r.languages.length && 'languages',
        ].filter(Boolean)
        expect(p.sections.map((s) => s.key)).toEqual(expected)
      })
    })
  }
}

// The parser only splits text into sections. It has no structured fields for
// job title, company or dates — so those can only be checked as "text is in
// the experience section" above, not extracted individually.
describe('structured field extraction', () => {
  it.todo('job title / company / dates as separate fields — NOT IMPLEMENTED in lib/ats.js')
})
