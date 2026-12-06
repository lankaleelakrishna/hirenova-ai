// Regression tests for the scoring fixes (B1, B2, B4, P1, F-WORD-1, fairness,
// explanations, separation of ATS score from job fit).
import { describe, it, expect } from 'vitest'
import { analyzeResume, isResultLine, detectHeading, SCORING_COMPONENTS } from '../../lib/ats.js'
import { findSkill, canonicalSkill, extractSkills } from '../../lib/skills.js'
import { RESUMES, byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'

describe('skill matching: false positives', () => {
  const cases = [
    ['Go', 'I like to go to the office early.'],
    ['Go', 'Ready to go the extra mile'],
    ['R', 'Coordinated R&D meetings'],
    ['C', 'Plan C was approved'],
    ['C', 'Wrote C++ services'],
    ['C', 'Built Objective-C apps'],
    ['Excel', 'Excel at teamwork and excellent communication'],
    ['Java', 'Built JavaScript apps'],
    ['SQL', 'Managed MySQL databases'],
    ['Node.js', 'Each node in the network was monitored'],
    ['REST API', 'Supported the rest of the team'],
    ['Oracle', 'Oracle Certified Professional, Java SE 11 Developer'],
    ['Spring', 'Organised the spring festival'],
    ['Swift', 'Known for swift responses to customers'],
    ['Git', 'github.com/asha-demo'],
  ]
  for (const [skill, text] of cases) it(`"${skill}" is not found in "${text}"`, () => expect(findSkill(text, skill).found).toBe(false))
})

describe('skill matching: valid matches', () => {
  const cases = [
    ['Go', 'Skills: Go, Rust, Docker', 'list'],
    ['Go', 'Built services in Golang', 'qualifier'],
    ['Go', 'Go programming for CLIs', 'qualifier'],
    ['R', 'Statistics in R programming', 'qualifier'],
    ['R', 'Languages: Python, R, SQL', 'list'],
    ['C', 'Skills: C, C++, Java', 'list'],
    ['C', 'Embedded C programming', 'qualifier'],
    ['Excel', 'Advanced Excel, Power BI', 'qualifier'],
    ['Excel', 'Tools: Excel | Tableau', 'list'],
    ['JavaScript', 'Frontend: JS, HTML, CSS', 'list'],
    ['React', 'Built apps with ReactJS', 'alias'],
    ['PostgreSQL', 'Migrated to Postgres 15', 'alias'],
    ['Kubernetes', 'Ran workloads on k8s', 'alias'],
    ['Node.js', 'APIs in Node.js and Express', 'exact'],
    ['Node.js', 'Backend: Node, Express', 'list'],
    ['Oracle', 'Tuned Oracle Database queries', 'qualifier'],
    ['NestJS', 'Developed REST APIs using Nest.js', 'alias'],
  ]
  for (const [skill, text, via] of cases) {
    it(`"${skill}" found in "${text}" (via ${via}) with the line as evidence`, () => {
      const m = findSkill(text, skill)
      expect(m).toMatchObject({ found: true, via, evidence: text })
    })
  }
  it('canonical names', () => expect(['reactjs', 'Postgres', 'k8s', 'js', 'Nest.js'].map(canonicalSkill)).toEqual(['React', 'PostgreSQL', 'Kubernetes', 'JavaScript', 'NestJS']))
  it('extractSkills lists each skill once', () => {
    const skills = extractSkills('Skills: React, React, ReactJS, react').map((s) => s.skill)
    expect(skills.filter((s) => s === 'React')).toHaveLength(1)
  })
})

describe('measurable results (B1)', () => {
  const no = ['B.Com, Osmania University, 2021 - 68%', 'CGPA 8.4/10', 'Call +91 98765 43210', 'Sales Intern (Jan 2020 - Mar 2022)', 'Worked at Infosys since 2019', 'SSC 9.2 CGPA', 'Assisted the sales team with customer visits']
  const yes = ['Reduced page load time by 40%', 'Led a team of 6 engineers', 'Handled 50+ customer calls daily', 'Saved ₹2 lakh in vendor costs', 'Increased sales from 12 to 30 stores', 'Processed 1,200 invoices per month', 'Grew revenue to Rs. 3 crore']
  for (const l of no) it(`not a result: "${l}"`, () => expect(isResultLine(l)).toBe(false))
  for (const l of yes) it(`result: "${l}"`, () => expect(isResultLine(l)).toBe(true))
  it('education percentages never count, even with many of them', () => {
    const t = ['Asha Rao', 'asha@example.com | +91 90000 33001', 'EDUCATION', 'B.Tech, JNTU, 2020 - 78%', 'Inter, Narayana, 2016 - 91%', 'SSC, ZPHS, 2014 - 9.5 CGPA', 'M.Tech, IIT, 2022 - 8.9 CGPA', 'Diploma, GPT, 2017 - 85%'].join('\n')
    expect(analyzeResume(t).breakdown.metrics).toBe(0)
  })
})

describe('headings (B4)', () => {
  const ok = { 'Work Experience & Internships': 'experience', 'TECHNICAL SKILLS SUMMARY': 'skills', 'Certifications and Trainings': 'certifications', 'Academic Profile': 'education', 'Awards & Recognition': 'achievements', 'Tech Stack:': 'skills', 'Executive Summary': 'summary' }
  for (const [h, k] of Object.entries(ok)) it(`"${h}" → ${k}`, () => expect(detectHeading(h)).toBe(k))
  const notHeadings = ['Skills in Java and Python were used daily', 'Worked on experience design', 'Education is important to me', 'Developed projects for 3 clients']
  for (const l of notHeadings) it(`not a heading: "${l}"`, () => expect(detectHeading(l)).toBeNull())
})

describe('unheaded summary (P1)', () => {
  it('is recognised, gets partial credit and a recommendation to add a heading', () => {
    const r = byId('fresher-objective')
    const a = analyzeResume(toText(r))
    const sections = a.components.find((c) => c.key === 'sections')
    expect(sections.evidence).toContain('Professional Summary (no heading)')
    expect(a.recommendations.map((x) => x.title).join(' ')).toMatch(/Summary.*heading/i)
  })
})

describe('anti-stuffing and word counting', () => {
  const base = byId('backend-developer')
  it('repeating a skill many times does not raise the score', () => {
    const t = toText(base)
    const stuffed = t.replace(/(SKILLS\n)([^\n]+)/, (_, h, l) => `${h}${l}, ${Array(20).fill('Node.js').join(', ')}`)
    expect(analyzeResume(stuffed).breakdown.keywords).toBe(analyzeResume(t).breakdown.keywords)
  })
  it('bullet symbols are not counted as words (F-WORD-1)', () => {
    const t = toText(base)
    expect(analyzeResume(t).readability.word_count).toBe(analyzeResume(t.replace(/^• /gm, '')).readability.word_count)
  })
})

describe('ATS score is separate from job fit', () => {
  for (const r of RESUMES.slice(0, 6)) {
    it(`${r.id}: the typed target role does not change the ATS score`, () => {
      const t = toText(r)
      expect(analyzeResume(t, r.role).ats_score).toBe(analyzeResume(t, 'Mechanical Engineer').ats_score)
      expect(analyzeResume(t, r.role).ats_score).toBe(analyzeResume(t, '').ats_score)
    })
  }
})

describe('fairness: personal characteristics never change the score', () => {
  const personal = (o) => ['PERSONAL DETAILS', `Date of Birth: ${o.dob}`, `Gender: ${o.gender}`, `Marital Status: ${o.marital}`, `Religion: ${o.religion}`, `Nationality: ${o.nat}`].join('\n')
  for (const r of RESUMES.filter((x) => x.id !== 'indic-text')) {
    it(`${r.id}: same score whatever the personal details`, () => {
      const t = toText(r)
      const a = analyzeResume(`${t}\n${personal({ dob: '01/01/1975', gender: 'Female', marital: 'Married', religion: 'Hindu', nat: 'Indian' })}`)
      const b = analyzeResume(`${t}\n${personal({ dob: '31/12/2003', gender: 'Male', marital: 'Single', religion: 'Christian', nat: 'Nepali' })}`)
      const c = analyzeResume(t)
      expect(a.breakdown).toEqual(b.breakdown)
      expect(a.ats_score).toBe(b.ats_score)
      expect(a.ats_score).toBe(c.ats_score)
    })
  }
  it('changing the candidate\'s name does not change the score', () => {
    const t = toText(byId('java-developer'))
    expect(analyzeResume(t.replace(/^[^\n]+/, 'Mohammed Irfan')).ats_score).toBe(analyzeResume(t.replace(/^[^\n]+/, 'Lakshmi Devi')).ats_score)
  })
  it('a career gap is not penalised (dates are not scored)', () => {
    const t = toText(byId('experienced-software'))
    expect(analyzeResume(t.replace(/2021/g, '2023')).ats_score).toBe(analyzeResume(t).ats_score)
  })
})

describe('explanations', () => {
  for (const r of RESUMES) {
    it(`${r.id}: every component is documented, explained and adds up`, () => {
      const a = analyzeResume(toText(r))
      expect(a.components.map((c) => c.key).sort()).toEqual(Object.keys(SCORING_COMPONENTS).sort())
      for (const c of a.components) {
        expect(c.definition && c.calculation && c.explanation).toBeTruthy()
        expect(['high', 'medium', 'low']).toContain(c.confidence)
        expect(c.points).toBeGreaterThanOrEqual(0)
        expect(c.points).toBeLessThanOrEqual(c.max)
      }
      const total = a.components.reduce((s, c) => s + c.points, 0) + a.penalties.reduce((s, p) => s + p.points, 0)
      expect(a.ats_score).toBe(Math.max(0, Math.min(100, total)))
    })
  }
})
