// AI resume improvement: the guardrails that stop the model adding facts, and
// the /api/ai/improve route. Gemini is never called: fetch is stubbed.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { assembleImprovedResume, parseModelJson, buildUserPrompt } from '../../lib/aiResume.js'
import { analyzeResume, parseResume } from '../../lib/ats.js'

const ORIGINAL = `Ravi Kumar
ravi.kumar@example.com | +91 98765 43210 | Hyderabad
I am a hard working developer looking for a job.
Experience
Software Intern, Acme Tech, Jun 2023 - Dec 2023
I was responsible for working on REST APIs using Java and Spring Boot. I also helped fix bugs and improved page load time by 30%.
Worked on a MySQL database with my team of 4 people.
Projects
Library App - built with React and Node.js for my college library
Education
B.Tech Computer Science, JNTU Hyderabad, 2020 - 2024, CGPA 8.1
Skills
Java, Spring Boot, MySQL, React, Node.js, Git
Languages
English, Telugu, Hindi`

const AI = {
  summary: 'Software developer with internship experience building REST APIs in Java and Spring Boot. Skilled in React, Node.js and MySQL. Reduced cloud costs by 45% using Kubernetes.',
  skills: [
    { group: 'Languages', items: ['Java'] },
    { group: 'Frameworks', items: ['Spring Boot', 'React', 'Node.js', 'Kubernetes'] },
    { group: 'Tools', items: ['MySQL', 'Git'] },
  ],
  sections: [
    {
      key: 'experience',
      entries: [{
        heading: 'Software Intern, Acme Tech',
        subheading: 'Jun 2023 - Dec 2023',
        bullets: [
          { text: 'Developed REST APIs using Java and Spring Boot.', source: 'I was responsible for working on REST APIs using Java and Spring Boot.' },
          { text: 'Improved page load time by 30% by fixing performance bugs.', source: 'I also helped fix bugs and improved page load time by 30%.' },
          { text: 'Managed a MySQL database with a team of 4 engineers, cutting query time by 45%.', source: 'Worked on a MySQL database with my team of 4 people.' },
          { text: 'Deployed services on Kubernetes.', source: '' },
        ],
      }],
    },
    {
      key: 'projects',
      entries: [{ heading: 'Library App — Google Developer Program', bullets: [{ text: 'Built a library app with React and Node.js.', source: 'Library App - built with React and Node.js for my college library' }] }],
    },
    {
      key: 'education',
      entries: [{ heading: 'B.Tech Computer Science, JNTU Hyderabad', subheading: '2020 - 2024', bullets: [{ text: 'CGPA 8.1', source: 'CGPA 8.1' }] }],
    },
  ],
}

describe('assembleImprovedResume guardrails', () => {
  const { text, stats } = assembleImprovedResume(ORIGINAL, AI)

  it('keeps the candidate’s own name and contact details', () => {
    const p = parseResume(text)
    expect(p.name).toBe('Ravi Kumar')
    expect(p.contact.email).toBe('ravi.kumar@example.com')
    expect(p.contact.phone).toContain('98765')
  })

  it('never adds a number or a skill the original does not have', () => {
    expect(text).not.toMatch(/45\s*%|\b45\b/)
    expect(text).not.toMatch(/Kubernetes/i)
    const origNums = new Set((ORIGINAL.match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, '')))
    for (const n of text.match(/\d[\d,]*(?:\.\d+)?/g) || []) expect(origNums.has(n.replace(/,/g, ''))).toBe(true)
    expect(stats.skillsDropped).toContain('Kubernetes')
  })

  it('reverts a bullet with invented facts to the original line, and drops one with no source', () => {
    expect(text).toContain('• Worked on a MySQL database with my team of 4 people.')
    expect(stats.bulletsReverted).toBe(1)
    expect(stats.bulletsDropped).toBe(1)
    expect(text).toContain('• Developed REST APIs using Java and Spring Boot.')
  })

  it('keeps the original section when a heading names something new', () => {
    expect(text).not.toMatch(/Google Developer Program/)
    expect(stats.sectionsKeptOriginal).toContain('projects')
    expect(text).toContain('Library App - built with React and Node.js for my college library')
  })

  it('keeps only the factual summary sentences', () => {
    expect(stats.summary).toBe('ai')
    expect(text).toContain('Software developer with internship experience')
  })

  it('keeps sections the AI did not return (Languages)', () => {
    expect(text).toMatch(/Languages\nEnglish, Telugu, Hindi/)
  })

  it('raises the ATS score of this weak resume', () => {
    expect(analyzeResume(text).ats_score).toBeGreaterThan(analyzeResume(ORIGINAL).ats_score)
  })
})

describe('model output parsing and prompt', () => {
  it('accepts JSON in a code fence and rejects other shapes', () => {
    expect(parseModelJson('```json\n{"summary":"","skills":[],"sections":[]}\n```').sections).toEqual([])
    expect(() => parseModelJson('{"hello":1}')).toThrow()
    expect(() => parseModelJson('not json')).toThrow()
  })
  it('marks resume and job description as data', () => {
    const p = buildUserPrompt('RESUME', { jobRole: 'Dev', jobDescription: 'JD' })
    expect(p).toContain('<resume>\nRESUME\n</resume>')
    expect(p).toContain('<job_description>\nJD\n</job_description>')
  })
})

// ── route ────────────────────────────────────────────────────────────────────

const req = (body, ip = '10.0.0.9') => new Request('http://localhost/api/ai/improve', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) })
const geminiReply = (obj) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }], modelVersion: 'test-model' }), { status: 200 })

describe('/api/ai/improve', () => {
  beforeEach(() => { vi.resetModules(); vi.stubEnv('GEMINI_API_KEY', 'test-key-not-real') })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('returns checked, improved text; the key goes only in the header to Google', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (url, init) => { calls.push({ url: String(url), init }); return geminiReply(AI) }))
    const { POST } = await import('../../app/api/ai/improve/route.js')
    const res = await POST(req({ text: ORIGINAL, jobRole: 'Java Developer' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.text).toContain('Ravi Kumar')
    expect(data.text).not.toMatch(/Kubernetes/)
    expect(JSON.stringify(data)).not.toContain('test-key-not-real')
    expect(calls[0].url).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//)
    expect(calls[0].url).not.toContain('test-key-not-real')
    expect(calls[0].init.headers['x-goog-api-key']).toBe('test-key-not-real')
  })

  it('503 when no API key is configured', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    const { POST } = await import('../../app/api/ai/improve/route.js')
    expect((await POST(req({ text: ORIGINAL }, '10.0.0.10'))).status).toBe(503)
  })

  it('rejects too-short and too-long input', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => geminiReply(AI)))
    const { POST } = await import('../../app/api/ai/improve/route.js')
    expect((await POST(req({ text: 'short' }, '10.0.0.11'))).status).toBe(400)
    expect((await POST(req({ text: 'x'.repeat(20001) }, '10.0.0.11'))).status).toBe(413)
  })

  it('rate-limits one client to 5 calls per 15 minutes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => geminiReply(AI)))
    const { POST } = await import('../../app/api/ai/improve/route.js')
    const codes = []
    for (let i = 0; i < 6; i++) codes.push((await POST(req({ text: ORIGINAL }, '10.0.0.12'))).status)
    expect(codes.slice(0, 5).every((c) => c === 200)).toBe(true)
    expect(codes[5]).toBe(429)
  })

  it('falls back to the second model, and never logs resume text on failure', async () => {
    const urls = []
    vi.stubGlobal('fetch', vi.fn(async (url) => { urls.push(String(url)); return new Response(JSON.stringify({ error: { message: 'overloaded' } }), { status: 503 }) }))
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { POST } = await import('../../app/api/ai/improve/route.js')
    const res = await POST(req({ text: ORIGINAL }, '10.0.0.13'))
    expect(res.status).toBe(502)
    expect(urls).toHaveLength(2)
    expect(urls[0]).toContain('gemini-3.5-flash-lite')
    expect(urls[1]).toContain('gemini-3.1-flash-lite')
    expect(errors.mock.calls.flat().join(' ')).not.toContain('Ravi')
  })
})

describe('tense of finished roles', () => {
  it('turns base-form openers into past tense, leaves other words alone', async () => {
    const { toPastTense, isFinishedEntry } = await import('../../lib/aiResume.js')
    expect(toPastTense('Write automation scripts using Selenium.')).toBe('Wrote automation scripts using Selenium.')
    expect(toPastTense('Help in testing of an HR portal.')).toBe('Helped in testing of an HR portal.')
    expect(toPastTense('Develop a web application.')).toBe('Developed a web application.')
    expect(toPastTense('Maintain a banking web application.')).toBe('Maintained a banking web application.')
    expect(toPastTense('Developed REST APIs.')).toBe('Developed REST APIs.')
    expect(toPastTense('Built a library app.')).toBe('Built a library app.')
    expect(toPastTense('Python scripts for reports.')).toBe('Python scripts for reports.')
    expect(isFinishedEntry('Intern', 'Wipro (Jan 2022 - Jun 2022)')).toBe(true)
    expect(isFinishedEntry('Engineer', 'Infosys (Jul 2022 - Present)')).toBe(false)
  })

  it('keeps present tense for a current role and fixes a finished one', () => {
    const ai = { summary: '', skills: [], sections: [{ key: 'experience', entries: [
      { heading: 'Associate Software Engineer - Infosys, Mysuru (Jul 2022 - Present)', bullets: [{ text: 'Maintain a banking web application.', source: '' }] },
      { heading: 'Intern - Wipro (Jan 2022 - Jun 2022)', bullets: [{ text: 'Write automation scripts using Selenium.', source: '' }] },
    ] }] }
    const original = 'Asha Rao\nasha@example.com\nExperience\nAssociate Software Engineer - Infosys, Mysuru (Jul 2022 - Present)\nMaintain a banking web application.\nIntern - Wipro (Jan 2022 - Jun 2022)\nWrote automation scripts using Selenium.'
    const { text } = assembleImprovedResume(original, ai)
    expect(text).toContain('• Maintain a banking web application.')
    expect(text).toContain('• Wrote automation scripts using Selenium.')
  })
})
