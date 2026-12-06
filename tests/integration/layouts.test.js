// Phase 1 "likely problems" A–F, checked against real files.
// Expectations describe CORRECT behaviour; failures are findings.
import { describe, it, expect, beforeAll } from 'vitest'
import { parseResume, joinWrapped } from '../../lib/ats.js'
import { buildAtsResume } from '../../lib/atsResume.js'
import { byId } from '../fixtures/resumes.js'
import { fixture, extractFixture, evidence } from '../helpers/io.js'
import { contains, sectionText, whereIs } from '../helpers/text.js'
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js'

describe('A. two-column PDF (sidebar layout)', () => {
  const r = byId('experienced-software')
  let text, p
  beforeAll(async () => { text = await extractFixture('layout-two-column.pdf'); p = parseResume(text); evidence('A-two-column.txt', text) })

  it('experience bullets come out intact (not mixed with sidebar text)', () => {
    const broken = r.experience.flatMap((e) => e.bullets).filter((b) => !contains(text, b))
    expect(broken).toEqual([])
  })
  it('no line mixes a sidebar item (skill) with main-column text', () => {
    const mixed = text.split('\n').filter((l) => r.skills.some((s) => l.startsWith(s) && l.length > s.length + 3))
    expect(mixed).toEqual([])
  })
  it('summary recognised and complete', () => expect(contains(sectionText(p, 'summary'), r.summary.text)).toBe(true))
  it('all skills land in the skills section', () => {
    expect(r.skills.filter((s) => whereIs(p, s) !== 'skills')).toEqual([])
  })
})

describe('B. multi-page PDF with running header and footer', () => {
  const r = byId('project-manager')
  let text, p, pages
  beforeAll(async () => {
    text = await extractFixture('layout-multipage.pdf')
    p = parseResume(text)
    pages = (await pdfjsLib.getDocument({ data: new Uint8Array(fixture('layout-multipage.pdf')) }).promise).numPages
    evidence('B-multipage.txt', text)
  })
  it('fixture really spans several pages', () => expect(pages).toBeGreaterThan(1))
  it('page header / footer text does not end up inside resume sections', () => {
    const leaks = p.sections.flatMap((s) => s.lines.filter((l) => /confidential|page \d+ of \d+|- resume$/i.test(l)).map((l) => `${s.key}: ${l}`))
    evidence('B-multipage-leaks.json', leaks)
    expect(leaks).toEqual([])
  })
  it('content that crosses a page break stays complete', () => {
    const broken = r.experience.flatMap((e) => e.bullets).filter((b) => !contains(text, b))
    expect(broken).toEqual([])
  })
  it('name is still detected (header text repeated on every page)', () => expect(p.name.toLowerCase()).toBe(r.name.toLowerCase()))
})

describe('C. DOCX with name and contact in the Word page header', () => {
  const r = byId('data-analyst')
  let text, p
  beforeAll(async () => { text = await extractFixture('layout-docx-header-footer.docx'); p = parseResume(text); evidence('C-docx-header.txt', text) })
  it('name is extracted', () => expect(p.name.toLowerCase()).toBe(r.name.toLowerCase()))
  it('email is extracted', () => expect(p.contact.email).toBe(r.email))
  it('phone is extracted', () => expect(p.contact.phone.replace(/\D/g, '')).toBe(r.phone.replace(/\D/g, '')))
  it('control: body content is extracted', () => expect(contains(text, r.experience[0].bullets[0])).toBe(true))
})

describe('D. tables (DOCX and PDF)', () => {
  const r = byId('multi-education')
  for (const file of ['layout-docx-tables.docx', 'layout-tables.pdf']) {
    describe(file, () => {
      let text, p, eduLines
      beforeAll(async () => {
        text = await extractFixture(file)
        p = parseResume(text)
        eduLines = joinWrapped(p.sections.find((s) => s.key === 'education')?.lines || []).filter(Boolean)
        evidence(`D-${file}.txt`, text)
      })
      it('every education value is present', () => {
        const missing = r.education.flatMap((e) => [e.degree, e.institution, e.year, e.score]).filter((v) => !contains(text, v))
        expect(missing).toEqual([])
      })
      it('each education row stays together (degree, institution and year on one line)', () => {
        const split = r.education.filter((e) => !eduLines.some((l) => contains(l, e.degree) && contains(l, e.institution) && contains(l, e.year)))
        expect(split.map((e) => e.degree)).toEqual([])
      })
      it('experience row stays together (role, company and dates on one line)', () => {
        const e = r.experience[0]
        expect(text.split('\n').some((l) => contains(l, e.title) && contains(l, e.company) && contains(l, e.dates))).toBe(true)
      })
    })
  }
})

describe('unusual section headings in a full resume', () => {
  const r = byId('fresher-objective')
  for (const file of ['layout-unusual-headings.txt', 'layout-unusual-headings.pdf']) {
    it(`${file}: experience, skills and education end up in the right sections`, async () => {
      const text = file.endsWith('.txt') ? fixture(file).toString('utf8') : await extractFixture(file)
      const p = parseResume(text)
      const placed = {
        company: whereIs(p, r.experience[0].company),
        // The skill also appears in the objective paragraph (now correctly the summary),
        // so check the skills section itself rather than the first section containing it.
        skill: contains(sectionText(p, 'skills'), r.skills[1]) ? 'skills' : whereIs(p, r.skills[1]),
        degree: whereIs(p, r.education[0].degree),
        certification: whereIs(p, r.certifications[0].slice(0, 30)),
      }
      evidence(`unusual-headings-${file}.json`, { sections_found: p.sections.map((s) => s.key), placed })
      expect(placed).toEqual({ company: 'experience', skill: 'skills', degree: 'education', certification: 'certifications' })
    })
  }
})

describe('F. weak-phrase rewriting keeps meaning and grammar', () => {
  const cases = [
    ['Responsible for preparing daily MIS reports', 'Prepared daily MIS reports'],
    ['Responsible for the payroll process', null],
    ['Worked on email support for a banking client', null],
    ['Helped new joiners learn the ticketing tool', null],
    ['Made a presentation for the client', null],
    ['Did data entry for 500 records', null],
    ['Was involved in the migration project', null],
    ['My role was to manage vendor payments', null],
    ['I have handled 50 calls a day', null],
  ]
  // Since the hardening work, rewrites are SUGGESTIONS: the converted resume
  // keeps the candidate's wording unless the suggestion is accepted.
  const results = []
  const resumeFor = (input) => `Test Person\ntest.person@example.com | +91 90000 22002\nEXPERIENCE\nAssociate, Example Co (2022 - Present)\n• ${input}`
  const bulletOf = (m) => m.sections.find((s) => s.key === 'experience').blocks.find((b) => b.kind === 'bullet')?.text
  beforeAll(() => {
    for (const [input] of cases) {
      const model = buildAtsResume(resumeFor(input), '')
      results.push({ input, output: bulletOf(model), suggestion: model.suggestions[0]?.after ?? null })
    }
    evidence('F-rewrites.json', results)
  })
  it('without approval, every bullet keeps the candidate\'s exact wording', () => {
    expect(results.filter((x) => x.output !== x.input)).toEqual([])
  })
  it('"Responsible for preparing" is suggested as "Prepared"', () => expect(results[0].suggestion).toBe(cases[0][1]))
  it('an accepted suggestion is applied', () => {
    const first = buildAtsResume(resumeFor(cases[0][0]), '')
    const model = buildAtsResume(resumeFor(cases[0][0]), '', { acceptedSuggestions: [first.suggestions[0].id] })
    expect(bulletOf(model)).toBe(cases[0][1])
  })
  it('"Helped X learn" stays grammatical (no "Supported new joiners learn")', () => {
    const r = results.find((x) => x.input.startsWith('Helped'))
    expect([r.output, r.suggestion].join(' | ')).not.toMatch(/Supported new joiners learn/)
  })
  it('"Worked on" is not changed into a different claim ("Contributed to")', () => {
    const r = results.find((x) => x.input.startsWith('Worked on'))
    expect([r.output, r.suggestion].join(' | ')).not.toMatch(/Contributed to/)
  })
  it('every number in the original bullet is kept (output and suggestion)', () => {
    const lost = results.filter((x) => (x.input.match(/\d+/g) || []).some((n) => !x.output.includes(n) || (x.suggestion && !x.suggestion.includes(n))))
    expect(lost).toEqual([])
  })
})
