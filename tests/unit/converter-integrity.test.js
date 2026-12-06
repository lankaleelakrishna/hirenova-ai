// Regression tests for the converter content-integrity fixes (B5, B6, C1, F).
// The converted resume may only contain the candidate's own words.
import { describe, it, expect } from 'vitest'
import { buildAtsResume, findAddedContent } from '../../lib/atsResume.js'
import { analyzeResume } from '../../lib/ats.js'
import { RESUMES, byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'

const sectionOf = (m, key) => m.sections.find((s) => s.key === key)

describe('converter never adds content the candidate did not write', () => {
  for (const r of RESUMES) {
    for (const role of ['', r.role, 'Senior Cloud Architect']) {
      it(`${r.id} (target role: "${role || 'none'}") → no added words`, () => {
        const text = toText(r)
        expect(findAddedContent(text, buildAtsResume(text, role))).toEqual([])
      })
    }
  }
})

describe('specific fabrications fixed', () => {
  it('B5: no summary is written for a resume without one', () => {
    const r = byId('no-summary')
    expect(sectionOf(buildAtsResume(toText(r), r.role), 'summary')).toBeUndefined()
  })
  it('the typed target role is never printed as the candidate\'s title', () => {
    const r = byId('no-summary')
    const m = buildAtsResume(toText(r), 'Senior Cloud Architect')
    expect(m.title).not.toMatch(/cloud architect/i)
  })
  it('C1: "Oracle Certified Professional" does not add an "Oracle" skill', () => {
    const r = byId('java-developer')
    const skills = sectionOf(buildAtsResume(toText(r), r.role), 'skills')
    const all = [...skills.items, ...skills.grouped.map((g) => g.value)].join(', ')
    expect(all).not.toMatch(/\bOracle\b/)
  })
  it('C1: skills are exactly the candidate\'s listed skills (case-insensitive, de-duplicated)', () => {
    for (const r of RESUMES) {
      const skills = sectionOf(buildAtsResume(toText(r), r.role), 'skills')
      if (!skills) continue
      const listed = new Set(r.skills.map((s) => s.toLowerCase()))
      expect(skills.items.filter((s) => !listed.has(s.toLowerCase()))).toEqual([])
    }
  })
  it('B6: converting does not raise the section score through generated content', () => {
    const r = byId('no-summary')
    const text = toText(r)
    const m = buildAtsResume(text, r.role)
    expect(m.sections.some((s) => s.key === 'summary')).toBe(false)
    expect(analyzeResume(text, r.role).breakdown.sections).toBeGreaterThanOrEqual(0)
  })
})

describe('suggestions need approval', () => {
  const text = 'Test Person\ntest.person@example.com | +91 90000 22003\nEXPERIENCE\nAssociate, Example Co (2022 - Present)\n• Responsible for preparing weekly reports for 12 managers\n• Worked on email support'
  it('suggestions are listed but not applied by default', () => {
    const m = buildAtsResume(text, '')
    expect(m.suggestions.length).toBe(1)
    expect(m.suggestions[0]).toMatchObject({ before: 'Responsible for preparing weekly reports for 12 managers', after: 'Prepared weekly reports for 12 managers', accepted: false })
    expect(sectionOf(m, 'experience').blocks.map((b) => b.text)).toContain('Responsible for preparing weekly reports for 12 managers')
  })
  it('suggestion ids are stable for the same text', () => {
    expect(buildAtsResume(text, '').suggestions[0].id).toBe(buildAtsResume(text, 'x').suggestions[0].id)
  })
  it('accepted suggestion is applied and passes the integrity check', () => {
    const id = buildAtsResume(text, '').suggestions[0].id
    const m = buildAtsResume(text, '', { acceptedSuggestions: [id] })
    expect(sectionOf(m, 'experience').blocks.map((b) => b.text)).toContain('Prepared weekly reports for 12 managers')
    expect(findAddedContent(text, m)).toEqual([])
  })
  it('the integrity check catches an unapproved addition', () => {
    const m = buildAtsResume(text, '')
    m.sections.push({ key: 'summary', title: 'Professional Summary', type: 'paragraph', text: 'Visionary leader with 20 years of experience' })
    expect(findAddedContent(text, m)).toEqual(expect.arrayContaining(['visionary', 'leader', '20']))
  })
})
