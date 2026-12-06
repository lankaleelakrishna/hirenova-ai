// Regression tests for scoring logic that produced wrong results.
import { describe, it, expect } from 'vitest'
import { analyzeResume, getRoleKeywords, parseResume } from '../../lib/ats.js'
import { extractResumeText } from '../../lib/extractText.js'
import { byId } from '../fixtures/resumes.js'
import { toDocxHeaderFooter } from '../fixtures/render.js'

const base = (extra = {}) => [
  extra.header ?? 'Kiran Kumar\nkiran.kumar@example.com | +91 98765 43210 | linkedin.com/in/kiran',
  'SUMMARY', extra.summary ?? 'Backend engineer with 4 years of experience building APIs.',
  'SKILLS', extra.skills ?? 'Java, Spring Boot, SQL, Docker, AWS, Git, REST API, Microservices, Kafka, Redis',
  'EXPERIENCE', 'Software Engineer, Acme Corp (2021 - Present)',
  ...(extra.bullets ?? [
    '• Built 14 REST APIs serving 2 million requests a day',
    '• Reduced latency by 35% with Redis caching',
    '• Led a team of 4 engineers to migrate 3 services to Kubernetes',
    '• Automated deployments, cutting release time from 2 days to 3 hours',
    '• Improved test coverage from 40% to 85%',
    '• Mentored 3 interns on Spring Boot and SQL',
  ]),
  'EDUCATION', 'B.Tech Computer Science, JNTU Hyderabad, 2020 - 8.1 CGPA',
].join('\n')

describe('target role → keyword set', () => {
  const kw = (role) => getRoleKeywords(role)
  const set = (anyOf) => (k) => anyOf.every((x) => k.includes(x))
  it('"JavaScript Developer" is not the Java (Spring/Hibernate) role', () => {
    expect(kw('JavaScript Developer')).not.toContain('Spring Boot')
    expect(kw('JavaScript Developer')).toContain('JavaScript')
  })
  it('"Java Developer" still gets Java keywords', () => expect(kw('Java Developer')).toContain('Spring Boot'))
  it('"Linux Administrator" is not a UX designer', () => expect(kw('Linux Administrator') || []).not.toContain('Figma'))
  it('"UX Designer" is a designer', () => expect(set(['Figma'])(kw('UX Designer'))).toBe(true))
  it('"React Native Developer" is a mobile role, not web frontend', () => expect(kw('React Native Developer')).toContain('React Native'))
  it('"Sales Engineer" is a sales role', () => expect(kw('Sales Engineer')).toContain('Lead Generation'))
  it('"Test Engineer" / "QA Tester" are testing roles', () => {
    expect(kw('Test Engineer')).toContain('Selenium')
    expect(kw('QA Tester')).toContain('Selenium')
  })
  it('"Contest coordinator" does not match testing', () => expect(kw('Contest coordinator') || []).not.toContain('Selenium'))
  it('"Accountant", "Recruiter", "Data Scientist" match their roles by word prefix', () => {
    expect(kw('Senior Accountant')).toContain('Tally')
    expect(kw('Technical Recruiter')).toContain('Recruitment')
    expect(kw('Data Scientist')).toContain('Machine Learning')
  })
  it('"Chrome extension developer" is not HR ("hr" inside a word)', () => expect(kw('Chrome extension developer')).not.toContain('Payroll'))
  it('empty or unknown role → no keyword set', () => {
    expect(kw('')).toBeNull()
    expect(kw('Astronaut')).toBeNull()
  })
})

describe('formatting penalties', () => {
  it('bullet glyphs (➤ ■ ◆) are bullets, not "decorative icons"', () => {
    const text = base({ bullets: ['➤ Built 14 REST APIs serving 2 million requests a day', '➤ Reduced latency by 35% with Redis caching', '■ Led a team of 4 engineers', '■ Improved test coverage from 40% to 85%', '◆ Mentored 3 interns', '◆ Automated 5 deployments'] })
    const a = analyzeResume(text)
    expect(a.penalties.map((p) => p.reason).join()).not.toMatch(/decorative/)
    expect(a.breakdown.bullets).toBe(10)
  })
  it('icons inside lines are still penalised', () => {
    const a = analyzeResume(base({ header: 'Kiran Kumar\n📧 kiran.kumar@example.com ☎ +91 98765 43210 🔗 linkedin.com/in/kiran 💼 Bengaluru 🎓 JNTU' }))
    expect(a.penalties.map((p) => p.reason).join()).toMatch(/decorative/)
  })
  it('a pipe-separated skills list is not a "table layout"', () => {
    const a = analyzeResume(base({ skills: 'Java | Spring Boot | SQL | Docker | AWS | Git | REST API | Microservices | Kafka | Redis | Linux | Jenkins | Maven' }))
    expect(a.penalties.map((p) => p.reason).join()).not.toMatch(/table/)
  })
  it('real table rows are penalised', () => {
    const rows = ['Degree | Institute | Year | Score', 'B.Tech | JNTU | 2020 | 8.1', 'Intermediate | Narayana | 2016 | 92%', 'SSC | ZPHS | 2014 | 9.5']
    const text = base().replace('B.Tech Computer Science, JNTU Hyderabad, 2020 - 8.1 CGPA', rows.join('\n'))
    expect(analyzeResume(text).penalties.map((p) => p.reason).join()).toMatch(/table rows/)
  })
  it('"My" at the start of a sentence counts as first person', () => {
    const summary = 'My goal is growth. My strength is APIs. My team trusts me. Me and my team shipped fast.'
    expect(analyzeResume(base({ summary })).penalties.map((p) => p.reason).join()).toMatch(/"I", "me", "my"/)
  })
  it('the degree "ME" is not the pronoun "me"', () => {
    const summary = 'ME in Thermal Engineering. ME project on turbines. ME thesis on 3 engines. ME and MBA holder. BE and ME graduate.'
    expect(analyzeResume(base({ summary })).penalties.map((p) => p.reason).join()).not.toMatch(/"I", "me", "my"/)
  })
  it('Roman numerals ("Class I", "Phase I") are not the pronoun I', () => {
    const summary = 'Cleared Class I exams. Delivered Phase I and Grade I projects. Led Level I support and Tier I escalations.'
    expect(analyzeResume(base({ summary })).penalties.map((p) => p.reason).join()).not.toMatch(/"I"/)
  })
})

describe('contact details', () => {
  it('a phone number at the bottom of the resume is found', () => {
    const text = base({ header: 'Kiran Kumar\nkiran.kumar@example.com' }) + '\nCONTACT\nMobile: +91 98765 43210'
    expect(parseResume(text).contact.phone).toBe('+91 98765 43210')
  })
  it('a labelled phone number in the middle is found', () => {
    const text = base({ header: 'Kiran Kumar\nkiran.kumar@example.com' }).replace('EDUCATION', 'Phone: 98765 43210\nEDUCATION')
    expect(parseResume(text).contact.phone).toBe('98765 43210')
  })
  it('a date range is never taken as a phone number', () => {
    const text = base({ header: 'Kiran Kumar\nkiran.kumar@example.com' })
    expect(parseResume(text).contact.phone).toBe('')
  })
  it('Word header contact details are scored', async () => {
    const r = byId('data-analyst')
    const text = await extractResumeText(new File([await toDocxHeaderFooter(r)], 'cv.docx'))
    expect(analyzeResume(text, r.role).breakdown.contact).toBeGreaterThanOrEqual(8)
  })
  it('contact details only in the Word FOOTER go to the top and are found', async () => {
    const { Document, Packer, Paragraph, TextRun, Footer } = await import('docx')
    const p = (t) => new Paragraph({ children: [new TextRun(t)] })
    const body = base({ header: 'Kiran Kumar' }).split('\n').map(p)
    const doc = new Document({ sections: [{ footers: { default: new Footer({ children: [p('kiran.kumar@example.com | +91 98765 43210')] }) }, children: body }] })
    const text = await extractResumeText(new File([await Packer.toBuffer(doc)], 'cv.docx'))
    expect(text.split('\n').slice(0, 2)).toEqual(['kiran.kumar@example.com | +91 98765 43210', 'Kiran Kumar'])
    const parsed = parseResume(text)
    expect(parsed.name).toBe('Kiran Kumar')
    expect(parsed.contact.phone).toBe('+91 98765 43210')
    expect(analyzeResume(text).breakdown.contact).toBe(8)
  })
})
