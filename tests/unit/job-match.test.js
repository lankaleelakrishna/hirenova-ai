// Job description analysis and the separate Job Match score.
import { describe, it, expect } from 'vitest'
import { analyzeJobDescription, matchResumeToJob, experienceTimeline } from '../../lib/jobMatch.js'
import { byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'

const NOW = new Date('2026-12-01T00:00:00Z')

const BACKEND_JD = `Senior Backend Engineer
Bengaluru · Full time

About the role
We are building payment APIs used by 2 million merchants.

Responsibilities
- Design and build REST APIs and microservices in Node.js
- Deploy services with Docker on AWS
- Improve API latency with caching

Requirements
- 3-5 years of experience in backend development
- Strong experience with NestJS and PostgreSQL
- Node.js, TypeScript, REST API
- B.Tech / B.E. in Computer Science or a related field

Nice to have
- Kubernetes
- Experience with Go
- AWS Certified Developer`

describe('analyzeJobDescription', () => {
  const jd = analyzeJobDescription(BACKEND_JD)
  it('title and seniority', () => expect(jd).toMatchObject({ title: 'Senior Backend Engineer', seniority: 'senior' }))
  it('required skills, each with the JD line as evidence', () => {
    expect(jd.required_skills.map((s) => s.skill).sort()).toEqual(['NestJS', 'Node.js', 'PostgreSQL', 'REST API', 'TypeScript', 'Microservices', 'Docker', 'AWS'].sort())
    expect(jd.required_skills.find((s) => s.skill === 'NestJS').evidence).toBe('Strong experience with NestJS and PostgreSQL')
  })
  it('preferred skills come from the "Nice to have" section (including "Experience with Go")', () => {
    expect(jd.preferred_skills.map((s) => s.skill).sort()).toEqual(['Go', 'Kubernetes'])
  })
  it('experience range, education level and certifications', () => {
    expect(jd.experience).toMatchObject({ min: 3, max: 5 })
    expect(jd.education).toMatchObject({ level: 'bachelor' })
    expect(jd.certifications.map((c) => c.name)).toEqual(['AWS Certified'])
  })
  it('responsibilities', () => expect(jd.responsibilities).toHaveLength(3))
  it('other phrasings: "minimum 2 years", "5+ years", "freshers"', () => {
    expect(analyzeJobDescription('Analyst\nMinimum 2 years of experience in SQL').experience).toMatchObject({ min: 2, max: null })
    expect(analyzeJobDescription('Lead\n5+ years building APIs').experience).toMatchObject({ min: 5 })
    expect(analyzeJobDescription('Trainee\nFreshers can apply').experience).toMatchObject({ min: 0 })
  })
  it('an ordinary word is not read as a skill ("go", "Excel at")', () => {
    const j = analyzeJobDescription('Sales Executive\nRequirements\n- Willing to go the extra mile\n- Excel at building client relationships')
    expect([...j.required_skills, ...j.preferred_skills].map((s) => s.skill)).toEqual([])
  })
})

describe('matchResumeToJob', () => {
  const resume = toText(byId('backend-developer'))
  const m = matchResumeToJob(resume, analyzeJobDescription(BACKEND_JD), { now: NOW })
  const comp = (k) => m.components.find((c) => c.key === k)
  const item = (k, req) => comp(k).items.find((i) => i.requirement === req)

  it('demonstrated skill → matched, with the resume line as evidence', () => {
    expect(item('required_skills', 'Docker')).toMatchObject({ status: 'matched', evidence: '• Containerised 9 services with Docker and deployed them on AWS ECS' })
  })
  it('related skill only → partially matched (MongoDB is not PostgreSQL; Express is related to NestJS)', () => {
    expect(item('required_skills', 'NestJS').status).toBe('partially_matched')
    expect(item('required_skills', 'NestJS').how).toMatch(/Related skill/)
  })
  it('absent skill → "not demonstrated", never "you lack"', () => {
    expect(item('required_skills', 'PostgreSQL').status).toBe('not_demonstrated')
    const perRequirementText = JSON.stringify(m.components.map((c) => [c.explanation, c.items.map((i) => i.how)]))
    expect(perRequirementText).not.toMatch(/you (do not|don't) have|lack/i)
  })
  it('experience from dates (Jun 2022 – Present at Dec 2026 ≈ 4.5 years ≥ 3) → matched', () => {
    expect(comp('experience')).toMatchObject({ status: 'matched', score: 1 })
  })
  it('education: B.E. meets bachelor level', () => expect(comp('education').status).toBe('matched'))
  it('certification not in resume → not demonstrated', () => expect(comp('certifications').status).toBe('not_demonstrated'))
  it('score is a weighted average of evaluable components, with coverage', () => {
    const ev = m.components.filter((c) => c.score != null)
    const w = ev.reduce((s, c) => s + c.weight, 0)
    expect(m.score).toBe(Math.round((ev.reduce((s, c) => s + c.weight * c.score, 0) / w) * 100))
    expect(m.coverage).toBe(100)
    expect(m.provisional).toBe(false)
  })
  it('deterministic', () => expect(matchResumeToJob(resume, analyzeJobDescription(BACKEND_JD), { now: NOW })).toEqual(m))
  it('notes explain that the score is not a hiring prediction', () => expect(m.notes.join(' ')).toMatch(/does not predict/))
})

describe('no job description → no job match score', () => {
  it('every component is not applicable and the score is null', () => {
    const m = matchResumeToJob(toText(byId('backend-developer')), analyzeJobDescription(''), { now: NOW })
    expect(m.score).toBeNull()
    expect(m.components.every((c) => c.status === 'not_applicable')).toBe(true)
  })
})

describe('keyword stuffing', () => {
  it('skills only listed (never used) earn partial credit, less than demonstrated skills', () => {
    const jd = analyzeJobDescription('Backend Engineer\nRequirements\n- NestJS, PostgreSQL, Kubernetes, TypeScript')
    const base = toText(byId('backend-developer'))
    const stuffed = base.replace(/(SKILLS\n)([^\n]+)/, '$1$2, NestJS, PostgreSQL, Kubernetes, TypeScript, NestJS, NestJS')
    const demonstrated = base.replace('• Designed REST APIs', '• Built NestJS services on PostgreSQL with TypeScript, deployed to Kubernetes\n• Designed REST APIs')
    const s = matchResumeToJob(stuffed, jd, { now: NOW })
    const d = matchResumeToJob(demonstrated, jd, { now: NOW })
    expect(s.components[0].items.every((i) => i.status === 'partially_matched')).toBe(true)
    expect(d.score).toBeGreaterThan(s.score)
  })
})

describe('experience timeline', () => {
  const resume = (lines) => ['Asha Rao', 'asha@example.com | +91 90000 44001', 'WORK EXPERIENCE', ...lines, 'EDUCATION', 'B.Tech, JNTU, 2018'].join('\n')
  it('merges overlapping jobs', () => {
    const t = experienceTimeline(resume(['Dev, A (Jan 2020 - Dec 2021)', 'Freelance, B (Jun 2021 - Dec 2021)']), NOW)
    expect(t.months).toBe(24)
  })
  it('reports gaps for information only — they do not change the experience score', () => {
    const jd = analyzeJobDescription('Developer\n2+ years of experience')
    const noGap = resume(['Dev, A (Jan 2019 - Dec 2020)', 'Dev, B (Jan 2021 - Dec 2021)'])
    const gap = resume(['Dev, A (Jan 2016 - Dec 2017)', 'Dev, B (Jan 2021 - Dec 2021)'])
    expect(experienceTimeline(gap, NOW).gaps).toEqual([{ months: 36 }])
    const a = matchResumeToJob(noGap, jd, { now: NOW }), b = matchResumeToJob(gap, jd, { now: NOW })
    expect(b.components.find((c) => c.key === 'experience').score).toBe(a.components.find((c) => c.key === 'experience').score)
    expect(b.notes.join(' ')).toMatch(/do not lower any score/)
  })
  it('no readable dates → insufficient evidence (excluded from the score, not a penalty)', () => {
    const m = matchResumeToJob(resume(['Developer at A', '• Built APIs']), analyzeJobDescription('Dev\n3 years experience'), { now: NOW })
    expect(m.components.find((c) => c.key === 'experience').status).toBe('insufficient_evidence')
    expect(m.coverage).toBeLessThan(100)
  })
  it('date formats: "Mar 2019 – Present", "03/2019 - 06/2020", "2018 to 2019", "Sept 2020 - Jan 2021"', () => {
    expect(experienceTimeline(resume(['A (03/2019 - 06/2020)']), NOW).months).toBe(16)
    expect(experienceTimeline(resume(['A (Sept 2020 - Jan 2021)']), NOW).months).toBe(5)
    expect(experienceTimeline(resume(['A (2018 to 2019)']), NOW)).toMatchObject({ months: 13, confidence: 'low' })
    expect(experienceTimeline(resume(['A (Mar 2026 – Present)']), NOW).months).toBe(10)
  })
})

describe('fairness', () => {
  it('personal details do not change the job match', () => {
    const jd = analyzeJobDescription(BACKEND_JD)
    const base = toText(byId('backend-developer'))
    const a = matchResumeToJob(`${base}\nPERSONAL DETAILS\nGender: Male\nDate of Birth: 01/01/1980\nMarital Status: Married`, jd, { now: NOW })
    const b = matchResumeToJob(`${base}\nPERSONAL DETAILS\nGender: Female\nDate of Birth: 01/01/2002\nMarital Status: Single`, jd, { now: NOW })
    expect(a.score).toBe(b.score)
  })
})
