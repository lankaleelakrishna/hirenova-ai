// ─────────────────────────────────────────────────────────────────────────────
// Convert the ATS resume model (buildAtsResume) into a LaTeX document.
//
// Output is a self-contained .tex file that compiles on any TeX Live /
// MiKTeX / Overleaf installation (a .zip with fonts/ for Telugu, whose font
// is not part of TeX Live):
//   • pdfLaTeX for Latin text (the common case)
//   • LuaLaTeX when the resume uses other scripts (Telugu, Hindi …) or symbols
//     such as ₹ that pdfLaTeX fonts cannot print. Nothing is ever deleted.
//
// ATS safety in every template: one column, no tables/images/icons, standard
// headings, no hyphenation, and a Unicode text layer (\pdfgentounicode) so the
// compiled PDF copies and parses as the original words.
// ─────────────────────────────────────────────────────────────────────────────
import { buildAtsResume, findAddedContent } from './atsResume'
import { getTemplate, FONTS, TEMPLATES } from './templates'
import { createZip } from './zip'

export { TEMPLATES, getTemplate }

// ── escaping ─────────────────────────────────────────────────────────────────

const SPECIAL = {
  '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '$': '\\$', '&': '\\&', '#': '\\#', '%': '\\%', '_': '\\_',
  '^': '\\textasciicircum{}', '~': '\\textasciitilde{}', '<': '\\textless{}', '>': '\\textgreater{}', '|': '\\textbar{}',
  '"': '\\textquotedbl{}', '`': '\\textasciigrave{}',
}

/**
 * Escape plain text for LaTeX so it prints exactly as written. Also breaks
 * the TeX ligatures that would change characters ("--" → en dash, ",," → „,
 * "''" → ”).
 */
export function latexEscape(text) {
  let s = ''
  for (const ch of String(text ?? '')) s += SPECIAL[ch] ?? ch
  return s
    .replace(/-(?=-)/g, '-{}')
    .replace(/,(?=,)/g, ',{}')
    .replace(/'(?=')/g, "'{}")
    .replace(/[\r\n\t]+/g, ' ')
}

// Characters pdfLaTeX prints with T1 + utf8 inputenc + textcomp. Anything else
// (Indic scripts, ₹, CJK, emoji …) switches the document to LuaLaTeX.
const PDFLATEX_SAFE_RE = /^[\x20-\x7E -ÿĀ-ķĹ-ňŊ-ž–—‘’‚“”„†‡•…‰€™]*$/

// Scripts LuaLaTeX can typeset. GNU FreeSerif ships with TeX Live and
// Overleaf; Telugu is not in it, so the Noto font is bundled with the .tex
// (a .zip download, fonts/ folder — the same files the site serves from /fonts).
// Kannada has no font in TeX Live and none bundled yet: its text is kept in
// the source, and the .tex explains how to add a font.
const SCRIPTS = [
  { babel: 'hindi', re: /[\u0900-\u097F\uA8E0-\uA8FF]/, font: 'free' },
  { babel: 'bengali', re: /[\u0980-\u09FF]/, font: 'free' },
  { babel: 'punjabi', re: /[\u0A00-\u0A7F]/, font: 'free' },
  { babel: 'gujarati', re: /[\u0A80-\u0AFF]/, font: 'free' },
  { babel: 'oriya', re: /[\u0B00-\u0B7F]/, font: 'free' },
  { babel: 'tamil', re: /[\u0B80-\u0BFF]/, font: 'free' },
  { babel: 'telugu', re: /[\u0C00-\u0C7F]/, font: 'bundle', family: 'NotoSansTelugu' },
  { babel: 'kannada', re: /[\u0C80-\u0CFF]/, font: 'none' },
  { babel: 'malayalam', re: /[\u0D00-\u0D7F]/, font: 'free' },
]

/** Font files (served from /fonts) that a LaTeX bundle must include. */
export function bundledFontFiles(scripts) {
  return scripts.filter((sc) => sc.font === 'bundle').flatMap((sc) => [`${sc.family}-Regular.ttf`, `${sc.family}-Bold.ttf`])
}

function resumeStrings(resume) {
  const out = [resume.name, resume.title, ...resume.contact]
  for (const s of resume.sections) {
    out.push(s.title)
    if (s.type === 'paragraph') out.push(s.text)
    else if (s.type === 'skills') out.push(...s.grouped.map((g) => `${g.label}: ${g.value}`), ...s.items)
    else out.push(...s.blocks.map((b) => b.text || ''))
  }
  return out.filter(Boolean)
}

/** 'pdflatex' or 'lualatex' — the engine a resume needs. */
export function latexEngine(resume) {
  return resumeStrings(resume).every((s) => PDFLATEX_SAFE_RE.test(s)) ? 'pdflatex' : 'lualatex'
}

// ── links ────────────────────────────────────────────────────────────────────

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
const URLISH_RE = /^(https?:\/\/|www\.)|^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|in|io|dev|org|net|me|co|ai|app|tech|xyz)(\/\S*)?$/i

/** URL for \href: percent-encode what LaTeX would treat specially. */
function hrefTarget(url) {
  return url.replace(/[\\{}\s^`|<>"]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'))
    .replace(/%(?![0-9A-F]{2})/gi, '%25')
    .replace(/~/g, '%7E')
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#')
}

/** Escaped text that may break after "/" "." "@" (long links and emails). */
function breakable(text) {
  const e = latexEscape(text)
  return text.length > 28 ? e.replace(/([/@.])/g, '$1\\allowbreak{}') : e
}

function contactItem(item) {
  if (EMAIL_RE.test(item)) return `\\href{mailto:${hrefTarget(item)}}{${breakable(item)}}`
  if (URLISH_RE.test(item) && !/\s/.test(item)) {
    const url = /^https?:\/\//i.test(item) ? item : `https://${item}`
    return `\\href{${hrefTarget(url)}}{${breakable(item)}}`
  }
  return latexEscape(item)
}

// ── preamble pieces ─────────────────────────────────────────────────────────

const pt = (n) => `${Math.round(n * 10) / 10}pt`

function headingMacro(t) {
  const s = t.spacing
  const before = pt(9 * s)
  const after = pt(4 * s)
  const title = '{\\color{accent}\\large\\bfseries #1}'
  const open = `\\par\\needspace{4\\baselineskip}\\vspace{${before}}`
  switch (t.heading) {
    case 'leader':
      return `${open}{\\color{accent}\\large\\bfseries #1\\ \\hrulefill}\\par\\nobreak\\vspace{${after}}`
    case 'center':
      return `${open}{\\centering\\color{accent}\\large\\bfseries #1\\par}\\nobreak\\vspace{2pt}{\\color{accent}\\hrule height 0.5pt}\\nobreak\\vspace{${after}}`
    case 'bar':
      return `${open}\\noindent\\textcolor{accent}{\\rule[-0.3ex]{3.5pt}{1.2em}}\\hspace{6pt}${title}\\par\\nobreak\\vspace{${after}}`
    case 'shaded':
      return `${open}\\noindent\\colorbox{accent!12}{\\parbox{\\dimexpr\\linewidth-2\\fboxsep\\relax}{\\strut\\color{accent}\\large\\bfseries #1}}\\par\\nobreak\\vspace{${after}}`
    case 'filled':
      return `${open}\\noindent\\colorbox{accent}{\\parbox{\\dimexpr\\linewidth-2\\fboxsep\\relax}{\\strut\\color{white}\\large\\bfseries #1}}\\par\\nobreak\\vspace{${after}}`
    case 'underline':
      return `${open}${title}\\par\\nobreak\\vspace{1pt}\\noindent\\textcolor{accent}{\\rule{2.6em}{2pt}}\\par\\nobreak\\vspace{${after}}`
    case 'double':
      return `${open}${title}\\par\\nobreak\\vspace{2pt}{\\color{accent}\\hrule height 0.5pt\\vskip 1.6pt\\hrule height 0.5pt}\\nobreak\\vspace{${after}}`
    case 'smallcaps':
      return `${open}{\\color{accent}\\large\\scshape #1}\\par\\nobreak\\vspace{${after}}`
    case 'ruleabove':
      return `${open}{\\color{accent}\\hrule height 1pt}\\nobreak\\vspace{3pt}${title}\\par\\nobreak\\vspace{${after}}`
    case 'rule':
    default:
      return `${open}${title}\\par\\nobreak\\vspace{2pt}{\\color{accent}\\hrule height 0.7pt}\\nobreak\\vspace{${after}}`
  }
}

function fontSetup(t, engine, scripts) {
  const font = FONTS[t.fontKey] || FONTS.lmodern
  if (engine === 'pdflatex') {
    return [
      '\\usepackage[T1]{fontenc}',
      '\\usepackage[utf8]{inputenc}',
      '\\usepackage{textcomp}',
      font.pkg,
      '\\input{glyphtounicode}',
      '\\pdfgentounicode=1',
    ].join('\n')
  }
  // LuaLaTeX: OpenType fonts shaped by HarfBuzz. Non-Latin scripts switch to
  // GNU FreeFont (ships with TeX Live and Overleaf) automatically by character.
  const family = font.family === 'sans' ? 'sf' : 'rm'
  const lines = [
    '\\usepackage{fontspec}',
    // Symbols the main font lacks (₹ …) come from GNU FreeFont.
    '\\directlua{luaotfload.add_fallback("hnfallback", {"FreeSerif:mode=harf;"})}',
    '\\defaultfontfeatures{RawFeature={fallback=hnfallback}}',
    '\\usepackage[english]{babel}',
    `\\babelfont{${family}}[Renderer=HarfBuzz, Ligatures=TeXOff]{${font.otf}}`,
  ]
  if (family === 'sf') lines.push('\\renewcommand{\\familydefault}{\\sfdefault}')
  for (const sc of scripts) {
    lines.push(`\\babelprovide[import, onchar=ids fonts]{${sc.babel}}`)
    if (sc.font === 'bundle') lines.push(`\\babelfont[${sc.babel}]{${family}}[Path=fonts/, Extension=.ttf, UprightFont=*-Regular, BoldFont=*-Bold, Renderer=HarfBuzz, Ligatures=TeXOff]{${sc.family}}`)
    else if (sc.font === 'free') lines.push(`\\babelfont[${sc.babel}]{${family}}[Renderer=HarfBuzz, Ligatures=TeXOff]{FreeSerif}`)
    else lines.push(`% ${sc.babel}: install a ${sc.babel} OpenType font and add  \\babelfont[${sc.babel}]{${family}}[Renderer=HarfBuzz, Ligatures=TeXOff]{<font name>}`)
  }
  return lines.join('\n')
}

// ── header ───────────────────────────────────────────────────────────────────

function headerTeX(resume, t) {
  const upper = t.heading !== 'smallcaps'
  const name = resume.name ? latexEscape(upper ? resume.name.toUpperCase() : resume.name) : ''
  const title = resume.title ? latexEscape(resume.title) : ''
  const contact = resume.contact.map(contactItem).join('\\hspace{0.5em}\\textbar\\hspace{0.5em}')
  const banner = t.header.startsWith('banner')
  const center = t.align === 'center'
  const nameColor = banner ? 'white' : 'accent'
  const lines = []
  if (name) lines.push(`{\\color{${nameColor}}\\${t.nameSize}\\bfseries ${name}\\par}\\vspace{5pt}`)
  if (title) lines.push(`{\\large ${title}\\par}\\vspace{3pt}`)
  if (contact) lines.push(`{\\small ${contact}\\par}`)
  const body = lines.join('\n')

  if (banner) {
    return [
      '\\noindent\\colorbox{accent}{\\parbox{\\dimexpr\\linewidth-2\\fboxsep\\relax}{%',
      `\\vspace{8pt}\\color{white}${center ? '\\centering' : '\\raggedright'}`,
      body,
      '\\vspace{6pt}}}\\par',
      `\\vspace{${pt(4 * t.spacing)}}`,
    ].join('\n')
  }
  const out = []
  if (t.header === 'topline') out.push('{\\color{accent}\\hrule height 3pt}\\vspace{10pt}')
  out.push(center ? `{\\centering\n${body}\n\\par}` : body)
  if (t.header === 'center-rule') out.push('\\vspace{6pt}{\\color{accent}\\hrule height 1.2pt}')
  out.push(`\\vspace{${pt(2 * t.spacing)}}`)
  return out.join('\n')
}

// ── body ─────────────────────────────────────────────────────────────────────

function sectionTeX(s, t) {
  const out = []
  const title = latexEscape(t.heading === 'smallcaps' ? s.title : s.title.toUpperCase())
  out.push(`\\cvsection{${title}}`)
  if (s.type === 'paragraph') {
    out.push(`${latexEscape(s.text)}\\par`)
  } else if (s.type === 'skills') {
    for (const g of s.grouped) out.push(`\\textbf{${latexEscape(g.label)}:} ${latexEscape(g.value)}\\par\\vspace{1pt}`)
    if (s.items.length) out.push(`${s.grouped.length ? '\\textbf{Additional:} ' : ''}${latexEscape(s.items.join(', '))}\\par`)
  } else {
    let inList = false
    const close = () => { if (inList) { out.push('\\end{itemize}'); inList = false } }
    for (const b of s.blocks) {
      if (b.kind === 'bullet') {
        if (!inList) { out.push('\\begin{itemize}'); inList = true }
        out.push(`  \\item{} ${latexEscape(b.text)}`)
        continue
      }
      close()
      if (b.kind === 'gap') out.push(`\\vspace{${pt(4 * t.spacing)}}`)
      else if (b.text.length < 90) out.push(`\\cvline{${latexEscape(b.text)}}`)
      else out.push(`${latexEscape(b.text)}\\par`)
    }
    close()
  }
  return out.join('\n')
}

/**
 * Build the LaTeX source for a resume model.
 * @param {ReturnType<typeof buildAtsResume>} resume
 * @param {string} templateId
 * @returns {{ tex: string, engine: 'pdflatex'|'lualatex', template: object }}
 */
export function generateAtsLatex(resume, templateId) {
  const t = getTemplate(templateId)
  const engine = latexEngine(resume)
  const all = resumeStrings(resume).join(' ')
  const scripts = engine === 'lualatex' ? SCRIPTS.filter((sc) => sc.re.test(all)) : []
  const fonts = bundledFontFiles(scripts)
  const font = FONTS[t.fontKey] || FONTS.lmodern
  const [r, g, b] = t.accent
  const s = t.spacing
  const pdfName = latexEscape(resume.name || 'Resume')

  const tex = `% ─────────────────────────────────────────────────────────────
% ${resume.name ? resume.name.replace(/[\r\n]/g, ' ') + ' — ' : ''}ATS-friendly resume
% Template: ${t.name} (${t.id}) · Font: ${font.name}
% Compile with ${engine === 'pdflatex' ? 'pdfLaTeX' : 'LuaLaTeX'}${engine === 'pdflatex' ? '' : ' (Overleaf: Menu → Compiler → LuaLaTeX)'}.
% Made with HireNova AI. Edit freely — every section is plain text below.
% ─────────────────────────────────────────────────────────────
\\documentclass[${t.bodyPt}pt,a4paper]{article}
\\usepackage[a4paper,margin=${t.margin}]{geometry}
${fontSetup(t, engine, scripts)}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage{needspace}
\\usepackage[hidelinks,unicode]{hyperref}
\\hypersetup{pdftitle={${pdfName} - Resume},pdfauthor={${pdfName}},pdfsubject={Resume}}

\\definecolor{accent}{RGB}{${r},${g},${b}}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\raggedright
\\hyphenpenalty=10000
\\exhyphenpenalty=10000
\\setlist[itemize]{leftmargin=1.4em,label={\\textbullet},itemsep=${pt(1.5 * s)},parsep=0pt,topsep=${pt(2 * s)}}

% Section heading and entry styles — change them here to restyle the resume.
\\newcommand{\\cvsection}[1]{${headingMacro(t)}}
\\newcommand{\\cvline}[1]{\\par\\vspace{${pt(2 * s)}}{\\bfseries #1}\\par\\nobreak}

\\begin{document}

${headerTeX(resume, t)}

${resume.sections.map((sec) => sectionTeX(sec, t)).join('\n\n')}

\\end{document}
`
  return { tex, engine, template: t, fonts }
}

/** File name for a resume download, e.g. Priya_Sharma_Resume_banner-navy.tex */
export function resumeFileName(resume, templateId, ext) {
  const safe = (resume.name || 'Resume').replace(/[^\p{L}\p{N} ]/gu, '').trim().replace(/\s+/g, '_') || 'Resume'
  return `${safe}_ATS_Resume_${getTemplate(templateId).id}.${ext}`
}

/** Build, integrity-check and return the LaTeX for the candidate's own text. */
export function buildResumeLatex(rawText, jobRole = '', templateId, options = {}) {
  const resume = buildAtsResume(rawText, jobRole, options)
  if (findAddedContent(rawText, resume).length) {
    throw new Error('We stopped the download because the converted resume contained words that are not in your resume. Please contact support.')
  }
  const { tex, engine, template, fonts } = generateAtsLatex(resume, templateId)
  const bundle = fonts.length > 0
  return { resume, tex, engine, template, fonts, bundle, fileName: resumeFileName(resume, template.id, bundle ? 'zip' : 'tex') }
}

/**
 * The bytes to download: the .tex itself, or — when the resume needs a font
 * TeX Live does not have (Telugu) — a .zip with main.tex and fonts/.
 */
export async function latexDownloadBlob(out, fetchFont = (f) => fetch(`/fonts/${f}`)) {
  if (!out.bundle) return new Blob([out.tex], { type: 'application/x-tex;charset=utf-8' })
  const files = [{ name: 'main.tex', data: out.tex }]
  for (const f of out.fonts) {
    const res = await fetchFont(f)
    if (!res.ok) throw new Error('Could not load the fonts for your resume. Please check your connection and try again.')
    files.push({ name: `fonts/${f}`, data: new Uint8Array(await res.arrayBuffer()) })
  }
  return new Blob([createZip(files)], { type: 'application/zip' })
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Browser: save the .tex (or .zip bundle). */
export async function downloadAtsLatex(rawText, jobRole = '', templateId, options = {}) {
  const out = buildResumeLatex(rawText, jobRole, templateId, options)
  saveBlob(await latexDownloadBlob(out), out.fileName)
  return out
}

/**
 * Browser: open the resume in Overleaf (overleaf.com) as a new project, where
 * it compiles to PDF, using Overleaf's documented "open in Overleaf" form API.
 * Runs only when the user clicks — the resume goes to Overleaf, not to us.
 * A bundle with fonts cannot be sent that way: it is downloaded instead and
 * the caller tells the user to upload the .zip (New Project → Upload Project).
 * @returns {Promise<{ uploadZip: boolean } & ReturnType<typeof buildResumeLatex>>}
 */
export async function openInOverleaf(rawText, jobRole = '', templateId, options = {}) {
  const out = buildResumeLatex(rawText, jobRole, templateId, options)
  if (out.bundle) {
    saveBlob(await latexDownloadBlob(out), out.fileName)
    window.open('https://www.overleaf.com/project', '_blank', 'noopener')
    return { ...out, uploadZip: true }
  }
  const form = Object.assign(document.createElement('form'), { method: 'POST', action: 'https://www.overleaf.com/docs', target: '_blank' })
  const field = (name, value) => form.appendChild(Object.assign(document.createElement('input'), { type: 'hidden', name, value }))
  field('encoded_snip', encodeURIComponent(out.tex))
  field('snip_name', out.fileName)
  field('engine', out.engine)
  document.body.appendChild(form)
  form.submit()
  form.remove()
  return { ...out, uploadZip: false }
}
