// LaTeX output (escaping, templates, bundles) and LaTeX input (.tex uploads).
import { describe, it, expect } from 'vitest'
import { latexEscape, generateAtsLatex, latexEngine, latexDownloadBlob, buildResumeLatex } from '../../lib/atsLatex.js'
import { latexToText, looksLikeLatex } from '../../lib/latexText.js'
import { TEMPLATES, LAYOUTS, PALETTES, FONTS, getTemplate, DEFAULT_TEMPLATE } from '../../lib/templates.js'
import { buildAtsResume } from '../../lib/atsResume.js'
import { analyzeResume, parseResume } from '../../lib/ats.js'
import { validateResumeFile, extractResumeText, readZipEntries } from '../../lib/extractText.js'
import { createZip, crc32 } from '../../lib/zip.js'
import { byId } from '../fixtures/resumes.js'
import { toText } from '../fixtures/render.js'

const doc = (body) => `\\documentclass{article}\n\\begin{document}\n${body}\n\\end{document}\n`

describe('template catalogue', () => {
  it('has hundreds of templates with unique ids and names', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(200)
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length)
    expect(new Set(TEMPLATES.map((t) => t.name)).size).toBe(TEMPLATES.length)
  })
  it('uses every layout, palette and font', () => {
    expect(new Set(TEMPLATES.map((t) => t.layout))).toEqual(new Set(LAYOUTS.map((l) => l.id)))
    expect(new Set(TEMPLATES.map((t) => t.palette))).toEqual(new Set(PALETTES.map((p) => p.id)))
    expect(new Set(TEMPLATES.map((t) => t.fontKey))).toEqual(new Set(Object.keys(FONTS)))
  })
  it('unknown or old ids fall back to the default template', () => {
    expect(getTemplate('modern').id).toBe(DEFAULT_TEMPLATE)
    expect(getTemplate(undefined).id).toBe(DEFAULT_TEMPLATE)
    expect(getTemplate('banner-teal').id).toBe('banner-teal')
  })
})

describe('latexEscape', () => {
  const nasty = [
    'C# & C++ at 100% for $5_000 ~ {ok} \\ ^ < > | "quoted"',
    'from 500 -- 300 --- done ,, odd `tick` and \'\'two\'\'',
    '[Contract] Engineer – Café Ñandú • Zürich… €10',
    'O\'Brien-Smith, Ś and Ł',
  ]
  for (const s of nasty) {
    it(`round-trips: ${s}`, () => expect(latexToText(doc(latexEscape(s)))).toBe(s))
  }
  it('never leaves a bare special character', () => {
    const e = latexEscape('# $ % & _ { } ~ ^ \\ < > |')
    // Remove the valid forms (\#, \textasciitilde{} …); nothing special may remain.
    const rest = e.replace(/\\[a-z]+\{\}/g, '').replace(/\\[#$%&_{}]/g, '')
    expect(rest).not.toMatch(/[#$%&_{}~^\\<>|]/)
  })
})

describe('generateAtsLatex', () => {
  const model = buildAtsResume(toText(byId('experienced-software')), 'Software Engineer')
  it('every template produces a complete document', () => {
    for (const t of TEMPLATES) {
      const { tex, engine } = generateAtsLatex(model, t.id)
      expect(engine).toBe('pdflatex')
      expect(tex).toContain('\\documentclass')
      expect(tex).toContain('\\begin{document}')
      expect(tex.trim().endsWith('\\end{document}')).toBe(true)
      expect(tex).toContain('\\pdfgentounicode=1') // copyable/ATS-readable PDF text
      expect((tex.match(/\\begin\{itemize\}/g) || []).length).toBe((tex.match(/\\end\{itemize\}/g) || []).length)
      // Balanced braces outside escapes
      const braces = tex.replace(/\\[{}]/g, '').split('').reduce((n, c) => n + (c === '{') - (c === '}'), 0)
      expect(braces).toBe(0)
    }
  })
  it('no tables, images or multi-column layouts (ATS-safe)', () => {
    for (const t of TEMPLATES.filter((_, i) => i % 16 === 0)) {
      const { tex } = generateAtsLatex(model, t.id)
      expect(tex).not.toMatch(/\\begin\{(tabular|table|multicols|minipage|figure)\}|\\includegraphics|fontawesome/)
    }
  })
  it('engine and bundled fonts follow the scripts used', () => {
    const indic = generateAtsLatex(buildAtsResume(toText(byId('indic-text')), ''), DEFAULT_TEMPLATE)
    expect(indic.engine).toBe('lualatex')
    expect(indic.tex).toContain('% Compile with LuaLaTeX')
    expect(indic.tex).toContain('\\babelprovide[import, onchar=ids fonts]{telugu}')
    expect(indic.tex).toContain('\\babelprovide[import, onchar=ids fonts]{hindi}')
    expect(indic.fonts).toEqual(['NotoSansTelugu-Regular.ttf', 'NotoSansTelugu-Bold.ttf'])
    expect(latexEngine({ name: 'A', title: '', contact: ['₹ 5 LPA'], sections: [] })).toBe('lualatex')
    expect(latexEngine({ name: 'Zoë Ñandú', title: '', contact: [], sections: [] })).toBe('pdflatex')
  })
  it('emails and links are clickable', () => {
    const { tex } = generateAtsLatex(model, DEFAULT_TEMPLATE)
    expect(tex).toMatch(/\\href\{mailto:meera\.nair@example\.com\}/)
    expect(tex).toMatch(/\\href\{https:\/\/github\.com\/meera-demo\}/)
  })
})

describe('downloads', () => {
  it('a Latin resume downloads as a single .tex', async () => {
    const out = buildResumeLatex(toText(byId('java-developer')), '', 'banner-navy')
    expect(out.fileName).toMatch(/_ATS_Resume_banner-navy\.tex$/)
    const blob = await latexDownloadBlob(out)
    expect(await blob.text()).toBe(out.tex)
  })
  it('a Telugu resume downloads as a .zip with main.tex and its fonts', async () => {
    const out = buildResumeLatex(toText(byId('indic-text')), '', 'classic-black')
    expect(out.fileName).toMatch(/\.zip$/)
    const fake = (f) => Promise.resolve(new Response(new Uint8Array([1, 2, 3, f.length])))
    const blob = await latexDownloadBlob(out, fake)
    const entries = await readZipEntries(await blob.arrayBuffer(), () => true)
    expect(Object.keys(entries).sort()).toEqual(['fonts/NotoSansTelugu-Bold.ttf', 'fonts/NotoSansTelugu-Regular.ttf', 'main.tex'])
    expect(new TextDecoder().decode(entries['main.tex'])).toBe(out.tex)
  })
  it('zip CRC-32 matches the reference value', () => {
    expect(crc32(new TextEncoder().encode('123456789')).toString(16)).toBe('cbf43926')
    expect(createZip([]).length).toBe(22)
  })
})

// A typical "Jake's resume" (the most used LaTeX resume on Overleaf), shortened.
const JAKE = String.raw`
\documentclass[letterpaper,11pt]{article}
\usepackage{latexsym}
\usepackage[empty]{fullpage}
\usepackage{titlesec}
\usepackage[hidelinks]{hyperref}
\newcommand{\resumeItem}[1]{\item\small{{#1 \vspace{-2pt}}}}
\newcommand{\resumeSubheading}[4]{
  \vspace{-2pt}\item
    \begin{tabular*}{0.97\textwidth}[t]{l@{\extracolsep{\fill}}r}
      \textbf{#1} & #2 \\
      \textit{\small#3} & \textit{\small #4} \\
    \end{tabular*}\vspace{-7pt}
}
\newcommand{\resumeSubHeadingListStart}{\begin{itemize}[leftmargin=0.15in, label={}]}
\newcommand{\resumeSubHeadingListEnd}{\end{itemize}}
\newcommand{\resumeItemListStart}{\begin{itemize}}
\newcommand{\resumeItemListEnd}{\end{itemize}\vspace{-5pt}}
\begin{document}
\begin{center}
    \textbf{\Huge \scshape Jake Ryan} \\ \vspace{1pt}
    \small 123-456-7890 $|$ \href{mailto:x@x.com}{\underline{jake@su.edu}} $|$
    \href{https://linkedin.com/in/jake}{\underline{linkedin.com/in/jake}} $|$
    \href{https://github.com/jake}{\underline{github.com/jake}}
\end{center}
%-----------EDUCATION-----------
\section{Education}
  \resumeSubHeadingListStart
    \resumeSubheading
      {Southwestern University}{Georgetown, TX}
      {Bachelor of Arts in Computer Science, Minor in Business}{Aug. 2018 -- May 2021}
  \resumeSubHeadingListEnd
\section{Experience}
  \resumeSubHeadingListStart
    \resumeSubheading
      {Undergraduate Research Assistant}{June 2020 -- Present}
      {Texas A\&M University}{College Station, TX}
      \resumeItemListStart
        \resumeItem{Developed a REST API using FastAPI and PostgreSQL to store data from learning management systems}
        \resumeItem{Developed a full-stack web application using Flask, React, PostgreSQL and Docker to analyze GitHub data}
        \resumeItem{Explored ways to visualize GitHub collaboration in a classroom setting, used by 120 students}
      \resumeItemListEnd
  \resumeSubHeadingListEnd
\section{Technical Skills}
 \begin{itemize}[leftmargin=0.15in, label={}]
    \small{\item{
     \textbf{Languages}{: Java, Python, C/C++, SQL (Postgres), JavaScript, HTML/CSS, R} \\
     \textbf{Frameworks}{: React, Node.js, Flask, JUnit, WordPress, FastAPI}
    }}
 \end{itemize}
\end{document}
`

const MODERNCV = String.raw`
\documentclass[11pt,a4paper,sans]{moderncv}
\moderncvstyle{classic}
\moderncvcolor{blue}
\usepackage[scale=0.75]{geometry}
\name{Priya}{Sharma}
\title{Data Analyst}
\address{Hyderabad}{Telangana}{India}
\phone[mobile]{+91~98765~43210}
\email{priya.sharma@example.com}
\social[linkedin]{priya-sharma}
\begin{document}
\makecvtitle
\section{Experience}
\cventry{2021--Present}{Data Analyst}{Acme Analytics}{Hyderabad}{}{Built 12 Power BI dashboards used by 40 managers; cut reporting time by 30\%.}
\section{Education}
\cventry{2017--2021}{B.Tech, Computer Science}{JNTU}{Hyderabad}{8.4/10}{}
\section{Skills}
\cvitem{Tools}{SQL, Excel, Power BI, Python}
\end{document}
`

describe('.tex upload (latexToText)', () => {
  it('detects LaTeX', () => {
    expect(looksLikeLatex(JAKE)).toBe(true)
    expect(looksLikeLatex('Plain text resume\nSkills: Excel')).toBe(false)
  })
  it("reads Jake's résumé: contact, sections, entries and bullets", () => {
    const text = latexToText(JAKE)
    expect(text).toContain('Jake Ryan')
    expect(text).toContain('123-456-7890 | jake@su.edu | linkedin.com/in/jake | github.com/jake')
    expect(text).toContain('Texas A&M University College Station, TX')
    expect(text).toContain('• Developed a REST API using FastAPI and PostgreSQL to store data from learning management systems')
    expect(text).toContain('Aug. 2018 – May 2021')
    expect(text).toContain('Languages: Java, Python, C/C++, SQL (Postgres), JavaScript, HTML/CSS, R')
    expect(text).not.toMatch(/\\|tabular|extracolsep|vspace|leftmargin/)
    const a = analyzeResume(text, 'Software Engineer')
    const p = parseResume(text)
    expect(p.name).toBe('Jake Ryan')
    expect(p.contact.email).toBe('jake@su.edu')
    expect(p.contact.phone).toBe('123-456-7890')
    expect(p.sections.map((s) => s.key)).toEqual(['education', 'experience', 'skills'])
    expect(a.breakdown.contact).toBe(10)
  })
  it('reads moderncv: personal data from the preamble and \\cventry', () => {
    const text = latexToText(MODERNCV)
    const p = parseResume(text)
    expect(p.name).toBe('Priya Sharma')
    expect(p.contact.email).toBe('priya.sharma@example.com')
    expect(p.contact.phone.replace(/\s/g, '')).toBe('+919876543210')
    expect(p.contact.linkedin).toBe('linkedin.com/in/priya-sharma')
    expect(text).toContain('Data Analyst, Acme Analytics, Hyderabad (2021–Present)')
    expect(text).toContain('cut reporting time by 30%')
    expect(text).toContain('Tools: SQL, Excel, Power BI, Python')
  })
  it('ignores comments but keeps escaped percent signs', () => {
    expect(latexToText(doc('Grew sales 40\\% % secret note\nnext'))).toBe('Grew sales 40% next')
  })
  it('accents and symbols', () => {
    expect(latexToText(doc("Ren\\'e Fran\\c{c}ois M\\\"uller \\textbullet{} 5\\textrupee{} \\LaTeX{} expert"))).toBe('René François Müller • 5₹ LaTeX expert')
  })
  it('a .tex upload scores like the same resume as plain text', async () => {
    for (const id of ['experienced-software', 'fresher-objective', 'project-manager']) {
      const r = byId(id)
      const { tex } = generateAtsLatex(buildAtsResume(toText(r), r.role), 'elegant-maroon')
      const fromTex = await extractResumeText(new File([tex], 'resume.tex'))
      const direct = analyzeResume(toText(r), r.role)
      const viaTex = analyzeResume(fromTex, r.role)
      expect(viaTex.breakdown.contact).toBe(direct.breakdown.contact)
      expect(viaTex.breakdown.keywords).toBe(direct.breakdown.keywords)
      expect(viaTex.breakdown.metrics).toBe(direct.breakdown.metrics)
    }
  })
})

describe('upload validation', () => {
  const file = (bytes, name) => new File([bytes], name)
  it('accepts .tex and .txt text files', async () => {
    expect(await validateResumeFile(file(JAKE, 'resume.tex'))).toEqual({ ok: true })
    expect(await validateResumeFile(file('Name\nSkills: Excel', 'resume.TXT'))).toEqual({ ok: true })
    // A multi-byte character cut at the 4 KB boundary is still valid UTF-8.
    expect(await validateResumeFile(file('a'.repeat(4095) + 'é more', 'r.txt'))).toEqual({ ok: true })
  })
  it('rejects binary files renamed to .tex, non-UTF-8 text, and .doc', async () => {
    expect((await validateResumeFile(file(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 1, 2]), 'resume.tex'))).ok).toBe(false)
    expect((await validateResumeFile(file(new Uint8Array([0x52, 0xe9, 0x73, 0x75, 0x6d, 0xe9]), 'resume.txt'))).ok).toBe(false)
    expect((await validateResumeFile(file('x', 'resume.doc'))).error).toMatch(/\.doc files are not supported/)
    expect((await validateResumeFile(file('x', 'resume.rtf'))).ok).toBe(false)
  })
  it('a .txt upload is read as plain text', async () => {
    expect(await extractResumeText(file('Asha Rao\nSKILLS\nExcel, SQL', 'cv.txt'))).toBe('Asha Rao\nSKILLS\nExcel, SQL')
  })
})
