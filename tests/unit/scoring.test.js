// Scoring transparency and consistency for lib/ats.js analyzeResume().
import { describe, it, expect } from 'vitest'
import { analyzeResume } from '../../lib/ats.js'
import { RESUMES } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { evidence } from '../helpers/io.js'

const sum = (b) => Object.values(b).reduce((a, n) => a + n, 0)
const rows = []

describe('ATS score', () => {
  for (const r of RESUMES) {
    const text = toText(r)
    it(`${r.id}: same input → same score (10 runs)`, () => {
      const scores = new Set(Array.from({ length: 10 }, () => analyzeResume(text, r.role).ats_score))
      expect(scores.size).toBe(1)
    })
    it(`${r.id}: score equals the sum of its breakdown (no hidden points)`, () => {
      const a = analyzeResume(text, r.role)
      rows.push({ id: r.id, score: a.ats_score, ...a.breakdown, words: a.readability.word_count })
      // Penalties can only lower the score; none of these fixtures should trigger one.
      expect(a.ats_score).toBe(Math.max(5, Math.min(98, sum(a.breakdown))))
    })
  }
  it('writes the score table', () => { evidence('scores-by-resume.json', rows); expect(rows.length).toBe(RESUMES.length) })
})
