// ─────────────────────────────────────────────────────────────────────────────
// JOB MATCH SCORE — only computed when the user supplies a job description.
//
// Separate from the ATS Compatibility score (lib/ats.js). It compares what the
// job description asks for with what the resume DEMONSTRATES. Every result
// carries the evidence it is based on.
//
// Statuses:
//   matched            evidence found in the resume
//   partially_matched  related evidence (e.g. listed but never used, MySQL for PostgreSQL)
//   not_demonstrated   no evidence found — this does NOT mean the candidate lacks it
//   insufficient_evidence  the resume could not be read well enough to judge (excluded from the score)
//   not_applicable     the job description does not ask for it (excluded from the score)
//
// The score does not predict hiring decisions. Weights are a documented product
// choice (JOB_MATCH_WEIGHTS), not an industry standard.
// Runs entirely in the browser; nothing is sent anywhere.
// ─────────────────────────────────────────────────────────────────────────────
import { parseResume, joinWrapped } from './ats'
import { extractSkills, findSkill, canonicalSkill } from './skills'

export const JOB_MATCH_VERSION = '1.0.0'

export const JOB_MATCH_WEIGHTS = {
  required_skills: { weight: 40, label: 'Required skills', why: 'The skills the employer says are essential carry the most weight.' },
  preferred_skills: { weight: 15, label: 'Preferred skills', why: '"Nice to have" skills help but are not essential.' },
  experience: { weight: 20, label: 'Experience', why: 'Years of experience compared with the minimum the job asks for.' },
  responsibilities: { weight: 10, label: 'Responsibilities', why: 'How closely your work points describe the duties of the job.' },
  education: { weight: 10, label: 'Education', why: 'Highest qualification compared with the one the job asks for.' },
  certifications: { weight: 5, label: 'Certifications', why: 'Only counted when the job asks for specific certifications.' },
}

// Credit per status (0–1). "Listed only" = in the skills list but never shown in work/projects.
const CREDIT = { demonstrated: 1, listed: 0.6, related: 0.3, none: 0 }

// Closely related skills that count as partial evidence for each other.
const RELATED = [
  ['PostgreSQL', 'MySQL', 'Oracle', 'SQL'],
  ['React', 'Next.js', 'Vue.js', 'Angular'],
  ['Node.js', 'Express', 'NestJS'],
  ['AWS', 'Azure', 'GCP'],
  ['Docker', 'Kubernetes'],
  ['Power BI', 'Tableau'],
  ['Jenkins', 'CI/CD'],
  ['TensorFlow', 'PyTorch'],
  ['Scrum', 'Agile'],
  ['JavaScript', 'TypeScript'],
]

const SENIORITY = [
  ['intern', /\bintern(ship)?\b|\btrainee\b/i],
  ['entry', /\bfresher\b|\bentry[- ]level\b|\bgraduate\b|\bjunior\b|\bjr\.?\b|\bassociate\b/i],
  ['senior', /\bsenior\b|\bsr\.?\b/i],
  ['lead', /\blead\b|\bprincipal\b|\bstaff\b|\barchitect\b/i],
  ['manager', /\bmanager\b|\bhead of\b|\bdirector\b/i],
]

const PREFERRED_HEAD = /\b(nice[- ]to[- ]have|good[- ]to[- ]have|preferred|bonus|desirable|plus points?|added advantage)\b/i
const REQUIRED_HEAD = /\b(requirements?|required|must[- ]have|qualifications?|skills( required)?|what (we|you) (need|bring)|who you are|eligibility|mandatory|technical skills)\b/i
const RESP_HEAD = /\b(responsibilities|what you('| wi)ll do|key duties|duties|your role|day[- ]to[- ]day|in this role you will)\b/i
const ABOUT_HEAD = /\b(about (the|this) (role|job|company|team)|about us|who we are|overview|benefits|perks|why join)\b/i
const PREFERRED_LINE = /\b(nice[- ]to[- ]have|good[- ]to[- ]have|preferred|is a plus|a plus|bonus|desirable|added advantage|familiarity with)\b/i

const BULLET_RE = /^\s*([•●▪■◆◇○◦►▶➢➤✓✔✦\-–—*·o]|\d+[.)])\s+/
const isHeadingLine = (l) => l.length <= 60 && !/[.]$/.test(l) && (/:$/.test(l) || l.split(/\s+/).length <= 6) && !BULLET_RE.test(l)

const DEGREE_LEVELS = [
  ['doctorate', 5, /\bph\.?\s?d\b|\bdoctorate\b/i],
  ['master', 4, /\bmaster'?s?\b|\bm\.?\s?tech\b|\bm\.?\s?e\.?\b(?!\w)|\bm\.?\s?sc\b|\bmca\b|\bmba\b|\bm\.?\s?com\b|\bpgdm\b|\bpost[- ]?graduat/i],
  ['bachelor', 3, /\bbachelor'?s?\b|\bb\.?\s?tech\b|\bb\.?\s?e\.?\b(?!\w)|\bb\.?\s?sc\b|\bbca\b|\bbba\b|\bb\.?\s?com\b|\bb\.?\s?a\.?\b(?!\w)|\bgraduat(e|ion)\b|\bdegree\b|\bundergraduate\b/i],
  ['diploma', 2, /\bdiploma\b|\bpolytechnic\b|\biti\b/i],
  ['school', 1, /\b(12th|10th|hsc|ssc|intermediate|class (x|xii)|higher secondary)\b/i],
]

const CERTIFICATIONS = [
  ['AWS Certified', /\baws certified\b|\baws (solutions architect|developer|sysops)\b/i],
  ['Azure certification', /\baz-\d{3}\b|\bazure (certified|fundamentals|administrator)\b/i],
  ['Google Cloud certification', /\bgoogle cloud certified\b|\bgcp certified\b/i],
  ['PMP', /\bpmp\b/i],
  ['Scrum certification (CSM/PSM)', /\bcsm\b|\bpsm\b|\bcertified scrum ?master\b/i],
  ['ITIL', /\bitil\b/i],
  ['CA / CMA / CS', /\bchartered accountant\b|\b(ca|cma|acca|cpa) (inter|final|qualified)\b|\bcompany secretary\b/i],
  ['Six Sigma', /\bsix sigma\b|\blean six sigma\b/i],
  ['Oracle Java certification', /\boracle certified\b.*\bjava\b|\bocjp\b|\bocp\b/i],
  ['Salesforce certification', /\bsalesforce certified\b/i],
  ['CCNA / CCNP', /\bccn[ap]\b/i],
  ['ISTQB', /\bistqb\b/i],
  ['Google Analytics certification', /\bgoogle analytics (certified|certification|individual qualification)\b|\bgaiq\b/i],
]

const STOP = new Set('a an and or the of to in on for with by from as at be is are will you your our we this that their it its into across using use within per such other new strong good ability able work working team teams including etc experience years year knowledge understanding skills skill'.split(' '))

const contentWords = (s) => new Set((s.toLowerCase().match(/[\p{L}][\p{L}\p{N}+#.-]*/gu) || []).map((w) => w.replace(/[.-]+$/, '')).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, '')))

// ── job description analysis ─────────────────────────────────────────────────

/**
 * Read a job description into a structured profile. Every requirement keeps
 * the JD line it came from as evidence.
 */
export function analyzeJobDescription(jdText) {
  const lines = (jdText || '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim())
  const nonEmpty = lines.filter(Boolean)

  // Title: an explicit "Job Title:" label, else the first short line.
  const labelled = nonEmpty.map((l) => l.match(/^(?:job title|position|role|designation)\s*[:\-–]\s*(.+)$/i)).find(Boolean)
  const firstShort = nonEmpty.find((l) => l.split(/\s+/).length <= 8 && !/[.:]$/.test(l) && !REQUIRED_HEAD.test(l) && !RESP_HEAD.test(l))
  const title = (labelled?.[1] || firstShort || '').trim()

  // Split into sections by heading-like lines.
  let mode = 'general'
  const tagged = []
  for (const l of lines) {
    if (!l) continue
    if (isHeadingLine(l)) {
      if (PREFERRED_HEAD.test(l)) { mode = 'preferred'; continue }
      if (ABOUT_HEAD.test(l)) { mode = 'about'; continue }
      if (RESP_HEAD.test(l)) { mode = 'responsibilities'; continue }
      if (REQUIRED_HEAD.test(l)) { mode = 'required'; continue }
    }
    tagged.push({ text: l.replace(BULLET_RE, ''), mode, bullet: BULLET_RE.test(l) })
  }

  // Skills: each taxonomy skill once; preferred when its line or section says so.
  const required = new Map()
  const preferred = new Map()
  for (const { text, mode: m } of tagged) {
    for (const s of extractSkills(text)) {
      const isPref = m === 'preferred' || PREFERRED_LINE.test(text)
      const target = isPref ? preferred : required
      if (!required.has(s.skill) && !target.has(s.skill)) target.set(s.skill, { skill: s.skill, category: s.category, evidence: text })
      if (!isPref && preferred.has(s.skill)) { preferred.delete(s.skill); required.set(s.skill, { skill: s.skill, category: s.category, evidence: text }) }
    }
  }

  // Experience: "3-5 years", "3 to 5 yrs", "minimum 2 years", "5+ years".
  let experience = null
  for (const { text } of tagged) {
    const range = text.match(/(\d{1,2})\s*(?:\+\s*)?(?:-|–|to)\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i)
    const min = text.match(/(?:minimum|min\.?|at least|atleast)\s*(?:of\s*)?(\d{1,2})\s*\+?\s*(?:years?|yrs?)|(\d{1,2})\s*\+\s*(?:years?|yrs?)|(\d{1,2})\s*(?:years?|yrs?)\s+(?:of\s+)?(?:\w+\s+){0,3}experience/i)
    if (range) { experience = { min: +range[1], max: +range[2], evidence: text }; break }
    if (min) { experience = { min: +(min[1] || min[2] || min[3]), max: null, evidence: text }; break }
  }
  if (!experience && /\bfreshers?\b|\b0\s*(?:-|to)\s*1\s*years?\b|\bno experience (?:required|needed)\b/i.test(jdText)) {
    experience = { min: 0, max: 1, evidence: nonEmpty.find((l) => /\bfreshers?\b|no experience/i.test(l)) || '' }
  }

  // Education: the lowest degree level the JD mentions as a requirement.
  let education = null
  for (const { text } of tagged) {
    if (!/\b(degree|bachelor|master|graduat|b\.?\s?tech|b\.?\s?e\b|m\.?\s?tech|mca|bca|mba|ph\.?\s?d|diploma|b\.?\s?com|b\.?\s?sc|qualification|education)\b/i.test(text)) continue
    const levels = DEGREE_LEVELS.filter(([, , re]) => re.test(text))
    if (!levels.length) continue
    const lowest = levels.reduce((a, b) => (a[1] <= b[1] ? a : b))
    if (!education || lowest[1] < education.rank) education = { level: lowest[0], rank: lowest[1], evidence: text }
  }

  const certifications = CERTIFICATIONS.filter(([, re]) => re.test(jdText)).map(([name, re]) => ({ name, evidence: nonEmpty.find((l) => re.test(l)) || '' }))

  // Responsibilities: bullet lines in a responsibilities section (or any bullet
  // with a verb-led sentence when the JD has no such heading).
  const respLines = tagged.filter((t) => t.mode === 'responsibilities' && t.text.split(/\s+/).length >= 4)
  const responsibilities = (respLines.length ? respLines : tagged.filter((t) => t.mode === 'general' && t.bullet && t.text.split(/\s+/).length >= 5)).map((t) => t.text).slice(0, 12)

  const seniority = (SENIORITY.find(([, re]) => re.test(title)) || [null])[0] ||
    (experience ? (experience.min >= 8 ? 'lead' : experience.min >= 5 ? 'senior' : experience.min >= 2 ? 'mid' : 'entry') : null)

  return {
    title,
    seniority,
    required_skills: [...required.values()],
    preferred_skills: [...preferred.values()],
    experience,
    education,
    certifications,
    responsibilities,
  }
}

// ── resume side ──────────────────────────────────────────────────────────────

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 }
const DATE_PART = String.raw`(?:(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s*'?(\d{4}|\d{2})(?!\d)|(\d{1,2})[/.-](\d{4})|((?:19|20)\d{2}))`
const RANGE_RE = new RegExp(`${DATE_PART}\\s*(?:-|–|—|to|till|until)\\s*(?:${DATE_PART}|(present|current|now|till date|ongoing|today))`, 'gi')

function toMonth(mon, yy, mm, myyyy, yyyy) {
  if (mon) {
    const y = yy.length === 2 ? 2000 + +yy : +yy
    return y * 12 + MONTHS[mon.toLowerCase().slice(0, 3)]
  }
  if (mm) return +myyyy * 12 + (+mm - 1)
  // Year only: the month is unknown, so assume mid-year (marked low confidence).
  if (yyyy) return +yyyy * 12 + 5
  return null
}

/**
 * Employment date ranges in the experience section → total months (overlaps
 * merged) and gaps. Year-only dates are marked low confidence.
 * @param {Date} now  used for "Present"
 */
export function experienceTimeline(resumeText, now = new Date()) {
  const p = parseResume(resumeText)
  const exp = p.sections.find((s) => s.key === 'experience')
  if (!exp) return { months: null, ranges: [], gaps: [], confidence: 'none' }
  const nowM = now.getFullYear() * 12 + now.getMonth()
  const ranges = []
  for (const line of joinWrapped(exp.lines)) {
    for (const m of line.matchAll(RANGE_RE)) {
      const start = toMonth(m[1], m[2], m[3], m[4], m[5])
      const end = m[11] ? nowM : toMonth(m[6], m[7], m[8], m[9], m[10])
      if (start == null || end == null || end < start || start < 1950 * 12) continue
      ranges.push({ start, end: Math.min(end, nowM), yearOnly: !m[1] && !m[3] && (!!m[11] || (!m[6] && !m[8])), evidence: line })
    }
  }
  if (!ranges.length) return { months: null, ranges: [], gaps: [], confidence: 'none' }
  const sorted = [...ranges].sort((a, b) => a.start - b.start)
  const merged = []
  for (const r of sorted) {
    const last = merged[merged.length - 1]
    if (last && r.start <= last.end + 1) last.end = Math.max(last.end, r.end)
    else merged.push({ start: r.start, end: r.end })
  }
  const months = merged.reduce((s, r) => s + (r.end - r.start + 1), 0)
  const gaps = []
  for (let i = 1; i < merged.length; i++) {
    const g = merged[i].start - merged[i - 1].end - 1
    if (g > 6) gaps.push({ months: g })
  }
  return { months, ranges, gaps, confidence: ranges.some((r) => r.yearOnly) ? 'low' : 'high' }
}

function highestDegree(resumeText) {
  const p = parseResume(resumeText)
  const edu = p.sections.find((s) => s.key === 'education')
  if (!edu) return null
  let best = null
  for (const line of joinWrapped(edu.lines).filter(Boolean)) {
    for (const [level, rank, re] of DEGREE_LEVELS) {
      if (re.test(line) && (!best || rank > best.rank)) best = { level, rank, evidence: line }
    }
  }
  return best
}

// ── matching ─────────────────────────────────────────────────────────────────

function matchSkill(skill, work, listed) {
  const inWork = findSkill(work, skill)
  if (inWork.found) return { status: 'matched', credit: CREDIT.demonstrated, how: 'Used in your experience or projects', evidence: inWork.evidence }
  const inList = findSkill(listed, skill)
  if (inList.found) return { status: 'partially_matched', credit: CREDIT.listed, how: 'Listed in your skills, but not shown in your experience or projects', evidence: inList.evidence }
  const group = RELATED.find((g) => g.includes(canonicalSkill(skill)))
  for (const other of group || []) {
    if (other === canonicalSkill(skill)) continue
    const m = findSkill(`${work}\n${listed}`, other)
    if (m.found) return { status: 'partially_matched', credit: CREDIT.related, how: `Related skill found: ${other}`, evidence: m.evidence }
  }
  return { status: 'not_demonstrated', credit: CREDIT.none, how: 'Not found in your resume', evidence: null }
}

const STATUS_TEXT = {
  matched: 'Matched', partially_matched: 'Partially matched', not_demonstrated: 'Not demonstrated', insufficient_evidence: 'Insufficient evidence', not_applicable: 'Not applicable',
}
export const statusText = (s) => STATUS_TEXT[s] || s

/**
 * Compare a resume with an analysed job description.
 * @param {string} resumeText
 * @param {ReturnType<typeof analyzeJobDescription>} job
 * @param {{ now?: Date }} [opts]
 */
export function matchResumeToJob(resumeText, job, opts = {}) {
  const p = parseResume(resumeText)
  // In the order given, so the best evidence (experience, projects) is found first.
  const secText = (keys) => keys.flatMap((k) => p.sections.filter((s) => s.key === k)).flatMap((s) => joinWrapped(s.lines)).filter(Boolean).join('\n')
  const work = secText(['experience', 'projects', 'achievements', 'summary'])
  const listed = [secText(['skills', 'certifications']), ...p.headerText].join('\n')
  const components = []
  const add = (key, score, status, explanation, items = []) => components.push({ key, label: JOB_MATCH_WEIGHTS[key].label, weight: JOB_MATCH_WEIGHTS[key].weight, why: JOB_MATCH_WEIGHTS[key].why, score, status, explanation, items })
  const avg = (items) => items.reduce((s, i) => s + i.credit, 0) / items.length
  const overall = (score) => (score == null ? null : score >= 0.8 ? 'matched' : score > 0 ? 'partially_matched' : 'not_demonstrated')

  // Skills
  for (const [key, list] of [['required_skills', job.required_skills], ['preferred_skills', job.preferred_skills]]) {
    if (!list.length) { add(key, null, 'not_applicable', `The job description does not list ${key === 'required_skills' ? 'required' : 'preferred'} skills we recognise.`); continue }
    const items = list.map((s) => ({ requirement: s.skill, jd_evidence: s.evidence, ...matchSkill(s.skill, work, listed) }))
    const score = avg(items)
    const n = items.filter((i) => i.status === 'matched').length
    add(key, score, overall(score), `${n} of ${items.length} shown in your experience or projects; ${items.filter((i) => i.status === 'partially_matched').length} partially; ${items.filter((i) => i.status === 'not_demonstrated').length} not demonstrated.`, items)
  }

  // Experience
  const tl = experienceTimeline(resumeText, opts.now)
  if (!job.experience) add('experience', null, 'not_applicable', 'The job description does not state a years-of-experience requirement.')
  else if (job.experience.min === 0) add('experience', 1, 'matched', 'Open to freshers / entry level.', [{ requirement: 'Fresher or entry level', jd_evidence: job.experience.evidence, status: 'matched', credit: 1, how: 'No minimum experience required', evidence: null }])
  else if (tl.months == null) add('experience', null, 'insufficient_evidence', 'We could not read employment dates in your Experience section, so this part is not scored. Use dates like "Jan 2021 – Present".')
  else {
    const years = tl.months / 12
    const ratio = Math.min(1, years / job.experience.min)
    const status = years >= job.experience.min ? 'matched' : ratio >= 0.75 ? 'partially_matched' : 'not_demonstrated'
    const yrs = (Math.round(years * 10) / 10).toString()
    add('experience', ratio, status,
      `About ${yrs} years of work found in your Experience dates; the job asks for ${job.experience.min}${job.experience.max ? `–${job.experience.max}` : '+'} years.${tl.confidence === 'low' ? ' Some dates have only a year, so this is approximate.' : ''} Whether all of it is relevant to this job is not judged automatically.`,
      [{ requirement: `${job.experience.min}${job.experience.max ? `–${job.experience.max}` : '+'} years`, jd_evidence: job.experience.evidence, status, credit: ratio, how: `${yrs} years from your dates`, evidence: tl.ranges.map((r) => r.evidence).slice(0, 3).join(' · ') }])
  }

  // Responsibilities
  if (!job.responsibilities.length) add('responsibilities', null, 'not_applicable', 'No responsibilities list found in the job description.')
  else {
    const workLines = work.split('\n')
    const items = job.responsibilities.map((r) => {
      const want = contentWords(r)
      let best = { overlap: 0, line: null }
      for (const l of workLines) {
        const have = contentWords(l)
        const overlap = [...want].filter((w) => have.has(w)).length / Math.max(1, want.size)
        if (overlap > best.overlap) best = { overlap, line: l }
      }
      const status = best.overlap >= 0.5 ? 'matched' : best.overlap >= 0.25 ? 'partially_matched' : 'not_demonstrated'
      return { requirement: r, status, credit: status === 'matched' ? 1 : status === 'partially_matched' ? 0.5 : 0, how: status === 'not_demonstrated' ? 'No similar work point found' : 'Similar work point', evidence: status === 'not_demonstrated' ? null : best.line?.replace(BULLET_RE, '') }
    })
    const score = avg(items)
    add('responsibilities', score, overall(score), `${items.filter((i) => i.status !== 'not_demonstrated').length} of ${items.length} duties have a similar point in your resume (word overlap — a rough guide, not a judgement of ability).`, items)
  }

  // Education
  if (!job.education) add('education', null, 'not_applicable', 'The job description does not state an education requirement.')
  else {
    const deg = highestDegree(resumeText)
    if (!deg) add('education', null, 'insufficient_evidence', 'We could not find a degree in your Education section, so this part is not scored.')
    else {
      const ok = deg.rank >= job.education.rank
      add('education', ok ? 1 : 0, ok ? 'matched' : 'not_demonstrated', ok ? `Your ${deg.level} qualification meets the ${job.education.level} level asked for.` : `The job asks for ${job.education.level} level; your highest qualification found is ${deg.level} level.`,
        [{ requirement: `${job.education.level} level`, jd_evidence: job.education.evidence, status: ok ? 'matched' : 'not_demonstrated', credit: ok ? 1 : 0, how: `Highest found: ${deg.level}`, evidence: deg.evidence }])
    }
  }

  // Certifications
  if (!job.certifications.length) add('certifications', null, 'not_applicable', 'The job description does not ask for specific certifications.')
  else {
    const items = job.certifications.map((c) => {
      const re = CERTIFICATIONS.find(([n]) => n === c.name)[1]
      const line = resumeText.split('\n').find((l) => re.test(l))
      return { requirement: c.name, jd_evidence: c.evidence, status: line ? 'matched' : 'not_demonstrated', credit: line ? 1 : 0, how: line ? 'Found in your resume' : 'Not found in your resume', evidence: line?.trim() || null }
    })
    const score = avg(items)
    add('certifications', score, overall(score), `${items.filter((i) => i.credit).length} of ${items.length} requested certifications found.`, items)
  }

  // Total over the components we could evaluate.
  const evaluable = components.filter((c) => c.score != null)
  const totalWeight = evaluable.reduce((s, c) => s + c.weight, 0)
  const score = totalWeight ? Math.round((evaluable.reduce((s, c) => s + c.weight * c.score, 0) / totalWeight) * 100) : null
  const coverage = Math.round((totalWeight / 100) * 100)

  return {
    score,
    coverage,
    provisional: coverage < 70,
    components,
    job,
    gaps: tl.gaps,
    version: JOB_MATCH_VERSION,
    notes: [
      '"Not demonstrated" means we could not find it in your resume — not that you do not have the skill. If you have it, add it with an example of where you used it.',
      'This score compares your resume with this job description only. It does not predict whether you will be shortlisted or hired.',
      ...(tl.gaps.length ? ['Gaps between jobs are shown for your information only and do not lower any score.'] : []),
    ],
  }
}
