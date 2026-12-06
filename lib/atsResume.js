// ─────────────────────────────────────────────────────────────────────────────
// Build the ATS-friendly resume model from the candidate's own text.
// The model is rendered as LaTeX (lib/atsLatex.js) or Word (lib/atsDocx.js).
// ─────────────────────────────────────────────────────────────────────────────
import { parseResume, SECTION_TITLES, joinWrapped, isBulletLike } from './ats'

const ORDER = ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements', 'languages', 'interests', 'personal', 'other']
// Lines that add nothing for an ATS (the old-style declaration at the end).
const DROP_LINE_RE = /hereby declare|true to the best of my knowledge|^(place|date|signature)\s*[:\-]?\s*\S{0,25}$/i
const BULLET_RE = /^\s*([•●▪■◆◇○◦►▶➢➤✓✔✦\-–—*·o]|\d+[.)])\s+/

// ── Content integrity ────────────────────────────────────────────────────────
// The converter only re-lays out what the candidate wrote. It never invents a
// summary, a job title or skills, and it never rewords a bullet on its own.
// Rewordings are offered as SUGGESTIONS; one is applied only when the
// candidate accepts it (options.acceptedSuggestions).

// Weak opening phrases → suggested stronger wording. Only rewrites that keep
// the sentence grammatical and the claim unchanged are listed; anything else
// (e.g. "Worked on …", "Helped X learn …") is left exactly as written.
const REWRITES = [
  { re: /^responsible for (managing|handling)\s+/i, to: () => 'Managed ' },
  { re: /^responsible for (developing|building)\s+/i, to: () => 'Developed ' },
  { re: /^responsible for ([a-z]+ing)\s+/i, to: (_, verb) => pastTense(verb) + ' ' }, // "responsible for preparing" → "Prepared"
  { re: /^worked on (developing|building)\s+/i, to: () => 'Developed ' },
  { re: /^(?:was )?involved in ([a-z]+ing)\s+/i, to: (_, verb) => pastTense(verb) + ' ' }, // "involved in testing" → "Tested"
  { re: /^helped in ([a-z]+ing)\s+/i, to: (_, verb) => 'Assisted in ' + verb.toLowerCase() + ' ' },
  { re: /^my role was to ([a-z]+)\s+/i, to: (_, verb) => pastFromBase(verb) + ' ' }, // "my role was to manage" → "Managed"
  { re: /^i (?:have |had )?([a-z]+ed|built|led|ran|made|wrote|taught|sold|won|did)\s+/i, to: (_, verb) => capitalize(verb.toLowerCase()) + ' ' }, // "I have handled" → "Handled"
  { re: /^duties included ([a-z]+ing)\s+/i, to: (_, verb) => pastTense(verb) + ' ' },
]

/**
 * Normalise text WITHOUT losing characters: Unicode is kept as written
 * (Telugu, Hindi, accented names, ₹ …). Only invisible control characters and
 * odd spaces are cleaned up. Font fallback for printing is handled by the PDF
 * renderer, never by deleting characters here.
 */
export function cleanText(s) {
  return (s || '')
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F­​﻿]/g, '')
    .replace(/[  -   　\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const IRREGULAR = { run: 'ran', make: 'made', write: 'wrote', build: 'built', lead: 'led', sell: 'sold', teach: 'taught', drive: 'drove', take: 'took', give: 'gave', get: 'got', keep: 'kept', set: 'set', put: 'put', hold: 'held', meet: 'met', send: 'sent', speak: 'spoke', grow: 'grew', win: 'won', do: 'did', see: 'saw', bring: 'brought', buy: 'bought', think: 'thought', find: 'found' }

// "preparing" → "Prepared", "planning" → "Planned", "writing" → "Wrote"
function pastTense(gerund) {
  const g = gerund.toLowerCase()
  let base = g.slice(0, -3)
  if (/([^aeiou])\1$/.test(base) && !/(ll|ss|ff|zz)$/.test(base)) base = base.slice(0, -1) // planning → plan
  for (const cand of [base, base + 'e']) if (IRREGULAR[cand]) return capitalize(IRREGULAR[cand])
  let past
  if (/[^aeiou]y$/.test(base)) past = base.slice(0, -1) + 'ied'
  else if (/e$/.test(base)) past = base + 'd'
  else if (/[aeiou][^aeiouwxy]$/.test(base) && /^(plan|ship|stop|drop|map|tag|log|scan|chat|commit)$/.test(base)) past = base + base.slice(-1) + 'ed'
  else past = base + 'ed'
  return capitalize(past)
}

// "manage" → "Managed", "lead" → "Led", "plan" → "Planned"
export function pastFromBase(verb) {
  const v = verb.toLowerCase()
  if (IRREGULAR[v]) return capitalize(IRREGULAR[v])
  return pastTense(v.endsWith('e') ? v.slice(0, -1) + 'ing' : /^(plan|ship|stop|drop|map|tag|log|scan|chat|commit)$/.test(v) ? v + v.slice(-1) + 'ing' : v + 'ing')
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

/** The candidate's bullet, unchanged apart from whitespace and the bullet glyph. */
function bulletText(line) {
  return cleanText(line.replace(BULLET_RE, ''))
}

/** A suggested stronger wording for a bullet, or null when no safe rewrite exists. */
export function suggestRewrite(text) {
  for (const { re, to } of REWRITES) {
    const m = text.match(re)
    if (!m) continue
    const after = capitalize((to(...m) + text.slice(m[0].length)).trim())
    if (after && after !== text) return after
    return null
  }
  return null
}

function buildSkills(sectionLines) {
  const items = []
  const push = (s) => {
    const v = cleanText(s).replace(/^[-:]+|[-:.]+$/g, '').trim()
    if (v && v.length <= 60 && !items.some((x) => x.toLowerCase() === v.toLowerCase())) items.push(v)
  }
  const grouped = [] // "Category: a, b, c" lines are kept as-is
  for (const l of joinWrapped(sectionLines)) {
    const t = l.replace(BULLET_RE, '').trim()
    if (!t) continue
    const m = t.match(/^([A-Za-z &/]{2,30}):\s*(.+)$/)
    if (m) grouped.push({ label: cleanText(m[1]), value: m[2].split(/[,|;•·]/).map(cleanText).filter(Boolean).join(', ') })
    else t.split(/[,|;•·]| {2,}/).forEach(push)
  }
  // Only the skills the candidate listed. Nothing is added from other parts of
  // the resume (e.g. "Oracle" from "Oracle Certified Professional").
  return { grouped, items }
}

/**
 * Build the ATS-friendly resume model from the candidate's own text.
 * @param {string} rawText
 * @param {string} [jobRole]  only used for suggestions; never written into the resume
 * @param {{ acceptedSuggestions?: string[] }} [options]  ids of suggestions the candidate approved
 * @returns {{ name, title, contact, sections, suggestions }}
 */
export function buildAtsResume(rawText, jobRole = '', options = {}) {
  const accepted = new Set(options.acceptedSuggestions || [])
  const p = parseResume(rawText)
  const out = {
    name: cleanText(p.name),
    title: '',
    contact: [p.contact.phone, p.contact.email, p.contact.location, p.contact.linkedin, p.contact.github, p.contact.website].map(cleanText).filter(Boolean),
    sections: [],
    suggestions: [],
  }
  // Header text: a short line is the job title; longer text (an objective written
  // without a heading) becomes part of the summary so nothing is lost.
  const headerLines = joinWrapped(p.headerText || []).map(cleanText).filter(Boolean)
  const titleLine = headerLines.find((l) => l.length <= 70 && l.split(/\s+/).length <= 9 && !/[.!?]$/.test(l))
  // The title comes only from the resume — the "target role" the user typed is
  // the job they want, not a title they hold, so it is never printed.
  out.title = titleLine || ''
  const intro = headerLines.filter((l) => l !== titleLine).join(' ')

  const byKey = {}
  for (const s of p.sections) byKey[s.key] = s

  const skills = buildSkills(byKey.skills?.lines || [])

  // Summary — only the candidate's own words. If they wrote none, there is none.
  let summary = byKey.summary ? joinWrapped(byKey.summary.lines).filter(Boolean).map(cleanText).join(' ') : ''
  if (intro) summary = summary ? `${intro} ${summary}` : intro

  // A bullet keeps the candidate's wording unless they accepted a suggestion for it.
  const bullet = (line, key) => {
    const original = bulletText(line)
    const suggested = suggestRewrite(original)
    if (!suggested) return original
    const id = suggestionId(key, original)
    const isAccepted = accepted.has(id)
    out.suggestions.push({ id, section: key, before: original, after: suggested, accepted: isAccepted, reason: 'Starts with a stronger action verb. Same meaning — please check it is accurate.' })
    return isAccepted ? suggested : original
  }

  for (const key of ORDER) {
    if (key === 'summary') {
      if (summary) out.sections.push({ key, title: SECTION_TITLES.summary, type: 'paragraph', text: summary })
      continue
    }
    if (key === 'skills') {
      if (skills.grouped.length || skills.items.length) out.sections.push({ key, title: SECTION_TITLES.skills, type: 'skills', ...skills })
      continue
    }
    const s = byKey[key]
    if (!s) continue
    const lines = joinWrapped(s.lines).filter((l) => !DROP_LINE_RE.test(l))
    const blocks = [] // entries: { kind: 'line' | 'bullet' | 'gap', text }
    for (const l of lines) {
      if (!l) { if (blocks.length && blocks[blocks.length - 1].kind !== 'gap') blocks.push({ kind: 'gap' }); continue }
      if (BULLET_RE.test(l)) blocks.push({ kind: 'bullet', text: bullet(l, key) })
      else if (['experience', 'projects', 'achievements'].includes(key) && isBulletLike(l)) blocks.push({ kind: 'bullet', text: bullet(l, key) })
      else blocks.push({ kind: 'line', text: cleanText(l) })
    }
    while (blocks.length && blocks[blocks.length - 1].kind === 'gap') blocks.pop()
    if (blocks.some((b) => b.kind !== 'gap')) out.sections.push({ key, title: SECTION_TITLES[key], type: 'blocks', blocks })
  }

  // Anything we couldn't classify is kept so nothing is lost.
  if (!p.sections.length) {
    const body = joinWrapped(p.lines.filter((l) => l !== p.name)).map(cleanText).filter(Boolean)
    out.sections.push({ key: 'other', title: SECTION_TITLES.other, type: 'blocks', blocks: body.map((t) => ({ kind: BULLET_RE.test(t) ? 'bullet' : 'line', text: t.replace(BULLET_RE, '') })) })
  }
  return out
}

/** Stable id for a suggestion: same resume text → same id. */
function suggestionId(section, text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return `${section}-${(h >>> 0).toString(36)}`
}

const wordsOf = (s) => (cleanText(s).toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}+#.'’-]*/gu) || []).map((w) => w.replace(/[.'’-]+$/, ''))

/**
 * Integrity check: every word in the converted resume must come from the
 * candidate's text, a section heading we print, or a suggestion they accepted.
 * Returns the words that would have been ADDED (empty array = nothing invented).
 */
export function findAddedContent(rawText, resume) {
  const allowed = new Set(wordsOf(rawText))
  for (const t of Object.values(SECTION_TITLES)) wordsOf(t).forEach((w) => allowed.add(w))
  for (const s of resume.suggestions || []) if (s.accepted) wordsOf(s.after).forEach((w) => allowed.add(w))
  const pieces = [resume.name, resume.title, ...resume.contact]
  for (const s of resume.sections) {
    if (s.type === 'paragraph') pieces.push(s.text)
    else if (s.type === 'skills') pieces.push(...s.grouped.map((g) => `${g.label} ${g.value}`), ...s.items)
    else pieces.push(...s.blocks.map((b) => b.text || ''))
  }
  const added = new Set()
  for (const w of wordsOf(pieces.join(' '))) if (!allowed.has(w)) added.add(w)
  return [...added]
}
