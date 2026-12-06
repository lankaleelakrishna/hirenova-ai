// Real LaTeX compilation of the generated resumes (opt-in: needs TeX Live).
//
//   LATEX_DOCKER=<container> npx vitest run tests/latex   (TeX Live inside a Docker container)
//   LATEX_LOCAL=1            npx vitest run tests/latex   (pdflatex/lualatex/pdftotext on PATH)
//   LATEX_ALL=1              also compile every fixture with every template (slow, ~1 h)
//   LATEX_RESUME=1           keep earlier results in the container; compile only what is missing
//
// Each case: compile → must succeed with no text running off the page →
// read the PDF back with pdftotext → every piece of the resume model must be
// there, section headings in order. Proves all templates work, not just that
// the .tex "looks right".
import { describe, it, expect, beforeAll } from 'vitest'
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { TEMPLATES, LAYOUTS } from '../../lib/templates.js'
import { generateAtsLatex } from '../../lib/atsLatex.js'
import { buildAtsResume } from '../../lib/atsResume.js'
import { RESUMES, byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'
import { evidence } from '../helpers/io.js'

const DOCKER = process.env.LATEX_DOCKER
const LOCAL = process.env.LATEX_LOCAL
const ENABLED = !!(DOCKER || LOCAL)
const DIR = path.resolve('tests/reports/latex')
const RESUME = !!process.env.LATEX_RESUME
const TIMEOUT = (process.env.LATEX_ALL ? 3 * 3600 : 1800) * 1000

// Hostile input: every LaTeX special character, TeX ligature triggers, a line
// starting with "[", very long links, and (second one) ₹ / ≥ which need LuaLaTeX.
const STRESS_BASE = [
  "Anaïs O'Brien-Smith",
  'Full-Stack Engineer & "Data" Lead',
  'anais_obrien+jobs@example.co.in | +91 98765 43210 | linkedin.com/in/anais-o-brien-a-very-long-profile-name-1234567890 | https://example.com/portfolio?ref=cv&lang=en#top',
  'SUMMARY',
  "Engineer with 100% focus on C# & C++ -- uses ~/bin, a_b, {braces}, \\backslash, ^caret, <angle> and | pipes; ,, commas, `ticks` and ''quotes'' --- all kept.",
  'SKILLS',
  'Languages: C#, C++, F#, R, Go, Node.js',
  'Tools: Git, Docker, CI/CD, $HOME scripts',
  'EXPERIENCE',
  '[Contract] Lead Engineer, Acme & Co. (2020 - Present)',
  '• [Hotfix] Reduced p95 latency by 40% -- from 500ms to 300ms',
  '• Wrote 1,000+ unit tests for 12 services_with_underscores',
  'EDUCATION',
  'B.Tech, Institute #1 of Technology, 2019 - 8.5/10 CGPA',
]
const STRESS = [
  { id: 'stress-pdflatex', role: 'Software Engineer', text: STRESS_BASE.join('\n') },
  { id: 'stress-unicode', role: 'Software Engineer', text: [...STRESS_BASE, 'ACHIEVEMENTS', '• Saved ₹12,00,000 per year with coverage ≥ 90% → 2× faster releases'].join('\n') },
]
const textOf = (r) => r.text ?? toText(r)

// Which (template, resume) pairs to compile.
function cases() {
  const out = []
  const add = (t, r) => out.push({ id: `${t.id}__${r.id}`, t, r })
  for (const t of TEMPLATES) for (const r of STRESS) add(t, r)
  if (process.env.LATEX_ALL) {
    for (const t of TEMPLATES) for (const r of RESUMES) add(t, r)
    return out
  }
  // Every template with the richest resume …
  for (const t of TEMPLATES) add(t, byId('experienced-software'))
  // … every resume with one template of each layout (palette only changes colour) …
  for (const l of LAYOUTS) {
    const t = TEMPLATES.find((x) => x.layout === l.id)
    for (const r of RESUMES) if (r.id !== 'experienced-software') add(t, r)
  }
  return out
}

const COMPILE_SH = `#!/bin/sh
f="$1"; b="\${f%.tex}"
[ -f "$b.exit" ] && exit 0
if grep -q '^% Compile with LuaLaTeX' "$f"; then e=lualatex; else e=pdflatex; fi
$e -interaction=nonstopmode -halt-on-error "$f" > "$b.stdout" 2>&1
echo $? > "$b.exit"
if [ -f "$b.pdf" ]; then pdftotext -enc UTF-8 "$b.pdf" "$b.txt"; pdfinfo "$b.pdf" | sed -n 's/^Pages: *//p' > "$b.pages"; fi
`

function compileAll(dir) {
  fs.writeFileSync(path.join(dir, 'compile1.sh'), COMPILE_SH)
  const run = 'cd WORK && ls *.tex | xargs -P 8 -n 1 sh compile1.sh'
  if (DOCKER) {
    if (!RESUME) execFileSync('docker', ['exec', DOCKER, 'rm', '-rf', '/work'])
    execFileSync('docker', ['exec', DOCKER, 'mkdir', '-p', '/work'])
    execFileSync('docker', ['cp', `${dir}/.`, `${DOCKER}:/work`])
    execFileSync('docker', ['exec', DOCKER, 'sh', '-c', run.replace('WORK', '/work')], { stdio: 'ignore', timeout: TIMEOUT })
    fs.rmSync(dir, { recursive: true, force: true })
    execFileSync('docker', ['cp', `${DOCKER}:/work`, dir])
  } else {
    execFileSync('sh', ['-c', run.replace('WORK', JSON.stringify(dir))], { stdio: 'ignore', timeout: TIMEOUT })
  }
}

// Only differences that do not change the words: whitespace / line breaks,
// ligatures, typographic quotes and dashes, case.
const squash = (s) => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[‘’‛′]/g, "'").replace(/[“”„‟″]/g, '"').replace(/[‐-―−]/g, '-').replace(/…/g, '...')
  .replace(/[•·]/g, '').replace(/\s+/g, '')

// Shaped Indic text (vowel signs, conjuncts) comes back from any PDF text
// extractor in visual, not logical, order. For such pieces: every Latin word
// must be there exactly, and every Indic character must be in the PDF text.
// (That the glyphs are drawn is checked separately via "Missing character".)
const COMPLEX_RE = /[ऀ-෿]/u
function present(hay, piece) {
  if (hay.includes(squash(piece))) return true
  if (!COMPLEX_RE.test(piece)) return false
  const latin = piece.split(/[ऀ-෿\s]+/u).map(squash).filter(Boolean)
  const indic = [...piece].filter((ch) => COMPLEX_RE.test(ch))
  return latin.every((w) => hay.includes(w)) && indic.every((ch) => hay.includes(ch))
}

function modelPieces(m) {
  const pieces = [m.name, m.title, ...m.contact]
  for (const s of m.sections) {
    if (s.type === 'paragraph') pieces.push(s.text)
    else if (s.type === 'skills') pieces.push(...s.grouped.flatMap((g) => [g.label, g.value]), ...s.items)
    else pieces.push(...s.blocks.filter((b) => b.text).map((b) => b.text))
  }
  return pieces.filter(Boolean)
}

describe.skipIf(!ENABLED)('LaTeX templates compile and keep every word', () => {
  const list = cases()
  const results = {}

  beforeAll(() => {
    if (!RESUME || DOCKER) fs.rmSync(DIR, { recursive: true, force: true })
    fs.mkdirSync(DIR, { recursive: true })
    for (const c of list) {
      c.model = buildAtsResume(textOf(c.r), c.r.role)
      c.out = generateAtsLatex(c.model, c.t.id)
      fs.writeFileSync(path.join(DIR, `${c.id}.tex`), c.out.tex)
    }
    // Same layout as the .zip bundle: fonts/ next to the .tex.
    const fonts = [...new Set(list.flatMap((c) => c.out.fonts))]
    fs.mkdirSync(path.join(DIR, 'fonts'), { recursive: true })
    for (const f of fonts) fs.copyFileSync(path.resolve('public/fonts', f), path.join(DIR, 'fonts', f))
    compileAll(DIR)
  }, TIMEOUT + 600000)

  it(`compiled ${list.length} documents`, () => {
    const summary = { total: list.length, failed: [], overfull: [], missing: [], engines: {} }
    for (const c of list) {
      const read = (ext) => { try { return fs.readFileSync(path.join(DIR, `${c.id}.${ext}`), 'utf8') } catch { return '' } }
      const exit = read('exit').trim()
      const log = read('log')
      const text = read('txt')
      summary.engines[c.out.engine] = (summary.engines[c.out.engine] || 0) + 1
      if (exit !== '0' || !text) {
        summary.failed.push({ id: c.id, exit, error: (log.match(/^! .*$/m) || [read('stdout').slice(-400)])[0] })
        continue
      }
      // Text pushed more than 2pt past the margin is visibly cut off.
      const over = [...log.matchAll(/Overfull \\hbox \(([\d.]+)pt too wide\)/g)].map((m) => +m[1]).filter((w) => w > 2)
      if (over.length) summary.overfull.push({ id: c.id, widths: over })
      // A glyph the font does not have is silently left blank in the PDF.
      const blank = [...log.matchAll(/^Missing character: There is no (\S+)/gm)].map((m) => m[1])
      if (blank.length) summary.failed.push({ id: c.id, exit, error: `unrendered characters: ${[...new Set(blank)].join(' ')}` })
      const hay = squash(text)
      const missing = modelPieces(c.model).filter((p) => !present(hay, p))
      const order = c.model.sections.map((s) => hay.indexOf(squash(s.title)))
      if (missing.length || order.some((p, i) => p < 0 || (i && p < order[i - 1]))) summary.missing.push({ id: c.id, missing, order })
      results[c.id] = { engine: c.out.engine, pages: +read('pages').trim() }
    }
    evidence('latex-compile.json', { ...summary, results })
    expect({ failed: summary.failed, overfull: summary.overfull, missing: summary.missing }).toEqual({ failed: [], overfull: [], missing: [] })
  })
})
