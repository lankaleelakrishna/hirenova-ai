// Reproductions of the 7 bugs reported in the Phase 1 audit (B1–B7).
// Each test states the CORRECT behaviour, so a FAILING test = bug confirmed.
// Phase 2 rule: the implementation is not changed to make these pass.
import { describe, it, expect } from 'vitest'
import { execSync } from 'child_process'
import { analyzeResume, hasKeyword, detectHeading } from '../../lib/ats.js'
import { buildAtsResume, cleanText } from '../../lib/atsResume.js'
import { byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { convertAndExtract } from '../helpers/convert.js'
import { evidence } from '../helpers/io.js'
import { contains } from '../helpers/text.js'

describe('B1 measurable results count years, percentages and CGPA', () => {
  const noAchievements = [
    'Ravi Teja', 'ravi.teja@example.com | +91 90000 22001',
    'SUMMARY', 'Hard working fresher looking for a job in sales.',
    'SKILLS', 'MS Office, Communication',
    'EXPERIENCE', 'Sales Intern, Example Traders (2023)', '• Assisted the sales team with customer visits',
    'EDUCATION', 'B.Com, Osmania University, 2021 - 68%', 'Intermediate, Narayana College, 2018 - 85%', 'SSC, ZPHS School, 2016 - 9.2 CGPA',
    'CERTIFICATIONS', 'Tally ERP 9 (2022)', 'Excel Basics (2023)',
  ].join('\n')

  it('a resume with no achievement numbers gets 0/15 for measurable results', () => {
    const a = analyzeResume(noAchievements)
    evidence('B1.json', { input: noAchievements, metrics: a.breakdown.metrics, has_metrics_flag: a.readability.has_metrics })
    expect(a.breakdown.metrics).toBe(0)
  })
  it('control: a resume with 5+ real achievement numbers gets 15/15', () => {
    expect(analyzeResume(toText(byId('experienced-software'))).breakdown.metrics).toBe(15)
  })
})

describe('B2 short skill names match ordinary words', () => {
  const sentence = 'I like to go to R&D meetings. Plan C was approved. Excel at teamwork and excellent communication.'
  for (const kw of ['Go', 'R', 'C', 'Excel']) {
    it(`"${kw}" is NOT found as a skill in: "${sentence}"`, () => expect(hasKeyword(sentence, kw)).toBe(false))
  }
  it('control: real skill mentions are still found', () => {
    expect(['Go', 'C', 'Excel'].map((k) => hasKeyword('Skills: Go, C, Excel', k))).toEqual([true, true, true])
  })
})

describe('B3 Telugu, Hindi and other Unicode text deleted by the converter', () => {
  const r = byId('indic-text')
  it('cleanText keeps Telugu and Hindi characters', () => {
    const input = 'తెలుగు సాహిత్యం / हिंदी'
    evidence('B3-cleanText.json', { input, output: cleanText(input) })
    expect(cleanText(input)).toBe(input)
  })
  it('cleanText keeps accented Latin letters outside Latin-1 (e.g. Ś)', () => expect(cleanText('Priya Śarma')).toBe('Priya Śarma'))
  it('converted resume model keeps the Telugu/Hindi parts of the summary and languages', () => {
    const model = JSON.stringify(buildAtsResume(toText(r), r.role))
    expect({ telugu: model.includes('తెలుగు'), hindi: model.includes('हिंदी') }).toEqual({ telugu: true, hindi: true })
  })
})

describe('B4 common section headings not recognised', () => {
  const cases = {
    'EXPERIENCE & PROJECTS': 'experience', 'Skills Summary': 'skills', 'Internships & Training': 'experience',
    'Academic Details': 'education', 'Work Experience': 'experience', 'Technical Skills:': 'skills', 'Languages Known': 'languages',
  }
  for (const [heading, key] of Object.entries(cases)) {
    it(`"${heading}" → ${key}`, () => expect(detectHeading(heading)).toBe(key))
  }
})

describe('B5 converter writes a summary the candidate never provided', () => {
  it('no summary in the original → no summary in the converted resume', () => {
    const r = byId('no-summary')
    const model = buildAtsResume(toText(r), r.role)
    const summary = model.sections.find((s) => s.key === 'summary')
    evidence('B5.json', { original_has_summary: false, converter_summary: summary?.text || null })
    expect(summary).toBeUndefined()
  })
})

describe('B6 the made-up summary raises the ATS score after conversion', () => {
  it('section score does not rise only because the converter invented a summary', async () => {
    const r = byId('no-summary')
    const original = analyzeResume(toText(r), r.role)
    const converted = analyzeResume((await convertAndExtract(toText(r), r.role)).text, r.role)
    evidence('B6.json', { original: original.breakdown, converted: converted.breakdown, original_score: original.ats_score, converted_score: converted.ats_score })
    expect(converted.breakdown.sections).toBe(original.breakdown.sections)
  })
})

describe('B7 dependency vulnerabilities (npm audit, production dependencies)', () => {
  it('no critical or high vulnerabilities', () => {
    let report
    try {
      report = JSON.parse(execSync('npm audit --omit=dev --json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
    } catch (e) {
      // npm audit exits non-zero when it finds problems; its JSON is still on stdout.
      report = JSON.parse(e.stdout || '{}')
    }
    const v = report.metadata?.vulnerabilities || {}
    evidence('B7.json', { vulnerabilities: v, packages: Object.keys(report.vulnerabilities || {}) })
    expect({ critical: v.critical ?? 'audit unavailable', high: v.high ?? 'audit unavailable' }).toEqual({ critical: 0, high: 0 })
  })
})
