// ─────────────────────────────────────────────────────────────────────────────
// Read the text of a LaTeX resume (.tex) — the same plain text a PDF of it
// would give, so it can be scored and converted like any upload.
//
// Not a TeX engine: it understands the commands resumes actually use —
// article/\section resumes, Jake's résumé (\resumeSubheading, \resumeItem …),
// moderncv (\cventry, \cvitem, \name, \email, \social …), awesome-cv, and the
// templates this site generates. Unknown commands keep their text arguments,
// layout commands (spacing, colours, rules, package setup) are dropped.
// ─────────────────────────────────────────────────────────────────────────────

const SYMBOLS = {
  '&': '&', '%': '%', $: '$', '#': '#', _: '_', '{': '{', '}': '}', ' ': ' ', ',': ' ', ';': ' ', ':': ' ', '!': '', '-': '', '@': '', '/': '', '|': '|',
}

// Accent commands → combining marks (then NFC).
const ACCENTS = { "'": '́', '`': '̀', '^': '̂', '"': '̈', '~': '̃', '=': '̄', '.': '̇', c: '̧', u: '̆', v: '̌', H: '̋', k: '̨', r: '̊' }

// Commands that print a character or word.
const WORDS = {
  textbullet: '•', textbar: '|', textasciitilde: '~', textbackslash: '\\', textless: '<', textgreater: '>', textquotedbl: '"',
  textasciicircum: '^', textasciigrave: '`', ldots: '…', dots: '…', textellipsis: '…', textendash: '–', textemdash: '—',
  textrupee: '₹', euro: '€', texteuro: '€', pounds: '£', textsterling: '£', S: '§', P: '¶', copyright: '©', textcopyright: '©',
  textregistered: '®', texttrademark: '™', textdegree: '°', textperthousand: '‰', textquotesingle: "'", textquoteleft: '‘',
  textquoteright: '’', textquotedblleft: '“', textquotedblright: '”', textdagger: '†', textdaggerdbl: '‡', textperiodcentered: '·',
  cdot: '·', bullet: '•', slash: '/', ss: 'ß', o: 'ø', O: 'Ø', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', aa: 'å', AA: 'Å', l: 'ł', L: 'Ł', i: 'ı',
  LaTeX: 'LaTeX', TeX: 'TeX', LaTeXe: 'LaTeX2e', times: '×', geq: '≥', ge: '≥', leq: '≤', le: '≤', pm: '±', rightarrow: '→', to: '→',
  leftarrow: '←', Rightarrow: '⇒', sim: '~', vert: '|', mid: '|', approx: '≈', infty: '∞', checkmark: '✓', textminus: '−',
  textpm: '±', texttimes: '×', textmu: 'µ', textonehalf: '½', textcent: '¢', textyen: '¥', textsection: '§',
}

// Spacing the reader itself inserts (between a command's arguments, table
// cells, \hfill). Marked so it can be dropped before punctuation —
// \textbf{Skills}{: Java} reads "Skills: Java" — while spacing the author
// typed is kept exactly as written.
const GAP = '\u0001'
const GAP_BEFORE_PUNCT_RE = /[\u0001 ]*\u0001[\u0001 ]*(?=[,.;:)])/g

// Commands that end a line.
const BREAKS = new Set(['par', 'newline', 'linebreak', 'break', 'cr', 'medskip', 'bigskip', 'smallskip', 'makecvtitle', 'maketitle'])
// Commands that separate items on a line (\hfill in "Company \hfill Dates").
const GAPS = new Set(['hfill', 'quad', 'qquad', 'enspace', 'enskip', 'hfil', 'dotfill', 'hrulefill', 'cvsep'])

// How many brace arguments to throw away (layout / setup commands).
const DROP_ARGS = {
  vspace: 1, hspace: 1, setlength: 2, addtolength: 2, settowidth: 2, usepackage: 1, RequirePackage: 1, documentclass: 1, definecolor: 3,
  colorlet: 2, color: 1, pagestyle: 1, thispagestyle: 1, includegraphics: 1, label: 1, input: 1, include: 1, rule: 2, fontsize: 2,
  linespread: 1, geometry: 1, hypersetup: 1, setcounter: 2, addtocounter: 2, addvspace: 1, needspace: 1, Needspace: 1, enlargethispage: 1,
  pagenumbering: 1, photo: 1, moderncvstyle: 1, moderncvcolor: 1, moderncvtheme: 2, setlist: 1, titleformat: 5, titlespacing: 5,
  titlerule: 0, fontspec: 1, setmainfont: 1, setsansfont: 1, setmonofont: 1, babelfont: 1, babelprovide: 1, newfontfamily: 2,
  selectfont: 0, columnratio: 1, nocite: 1, bibliographystyle: 1, bibliography: 1, special: 1, pdfbookmark: 2, phantomsection: 0,
  hyphenation: 1, urlstyle: 1, raggedbottom: 0, fancyhf: 1, renewcommand: 1, newcommand: 1, providecommand: 1, DeclareRobustCommand: 1,
  newenvironment: 3, renewenvironment: 3, newlength: 1, def: 1, let: 0, makeatletter: 0, makeatother: 0, directlua: 1,
  defaultfontfeatures: 1, pdfgentounicode: 0, cvsectionsep: 0, faicon: 1, icon: 1, ifdefined: 0,
}
// Commands whose FIRST argument(s) are settings and the last is text.
const DROP_FIRST = { textcolor: 1, colorbox: 1, fcolorbox: 2, parbox: 1, raisebox: 1, makebox: 0, framebox: 0, resizebox: 2, scalebox: 1, rotatebox: 1, hyperlink: 1, foreignlanguage: 1 }

// Section-like commands: their argument is a heading line.
const HEADINGS = new Set(['section', 'subsection', 'subsubsection', 'chapter', 'part', 'paragraph', 'subparagraph', 'cvsection', 'cvsubsection', 'sectionTitle', 'cvheading', 'resumesection', 'rSection'])

// Known resume macros: number of arguments and how to print them.
const MACROS = {
  // Jake's résumé
  resumeSubheading: [4, (a) => `${a[0]}  ${a[1]}\n${a[2]}  ${a[3]}`],
  resumeSubSubheading: [2, (a) => `${a[0]}  ${a[1]}`],
  resumeProjectHeading: [2, (a) => `${a[0]}  ${a[1]}`],
  resumeItem: [1, (a) => `• ${a[0]}`],
  resumeSubItem: [1, (a) => `• ${a[0]}`],
  // moderncv / awesome-cv
  cvitem: [2, (a) => (a[0] ? `${a[0]}: ${a[1]}` : a[1])],
  cvitemwithcomment: [3, (a) => `${a[0]}: ${a[1]}${a[2] ? ` (${a[2]})` : ''}`],
  cvlistitem: [1, (a) => `• ${a[0]}`],
  cvlistdoubleitem: [2, (a) => `• ${a[0]}\n• ${a[1]}`],
  cvdoubleitem: [4, (a) => `${a[0]}: ${a[1]}\n${a[2]}: ${a[3]}`],
  cvline: [1, (a) => a[0]],
  cvskill: [2, (a) => `${a[0]}: ${a[1]}`],
  cvhonor: [4, (a) => [a[0], a[1], a[2], a[3]].filter(Boolean).join(', ')],
  // this site's own output
  cvcontact: [1, (a) => a[0]],
}

// moderncv / awesome-cv personal data, usually set in the preamble.
const PERSONAL = {
  name: (a) => a.filter(Boolean).join(' '), firstname: (a) => a[0], familyname: (a) => a[0], author: (a) => a[0],
  title: (a) => a[0], position: (a) => a[0], address: (a) => a.filter(Boolean).join(', '), mobile: (a) => a[0],
  phone: (a) => a[0], email: (a) => a[0], homepage: (a) => a[0], github: (a) => `github.com/${a[0]}`,
  linkedin: (a) => `linkedin.com/in/${a[0]}`, extrainfo: (a) => a[0], quote: (a) => a[0],
}
const SOCIAL = { linkedin: 'linkedin.com/in/', github: 'github.com/', gitlab: 'gitlab.com/', twitter: 'twitter.com/', stackoverflow: 'stackoverflow.com/users/' }

const LIST_ENVS = new Set(['itemize', 'enumerate', 'description', 'compactitem', 'compactenum', 'cvitems', 'cvhonors', 'resume_list'])
// Environment arguments that are layout, not text: \begin{tabular}{l r}
const ENV_ARGS = { tabular: 1, 'tabular*': 2, tabularx: 2, tabulary: 2, longtable: 1, minipage: 1, multicols: 1, paracol: 1, adjustwidth: 2, wrapfigure: 2, cventries: 0, cvsection: 1 }

/** Remove % comments (not \%). */
function stripComments(src) {
  return src.split('\n').map((line) => {
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '\\') { i++; continue }
      if (line[i] === '%') return line.slice(0, i)
    }
    return line
  }).join('\n')
}

/** The content of a {…} group starting at src[i] === '{'. Returns [content, indexAfter]. */
function readGroup(src, i) {
  let depth = 0
  for (let j = i; j < src.length; j++) {
    const c = src[j]
    if (c === '\\') { j++; continue }
    if (c === '{') depth++
    else if (c === '}' && --depth === 0) return [src.slice(i + 1, j), j + 1]
  }
  return [src.slice(i + 1), src.length]
}

/** An optional [...] argument at src[i] (after spaces). Returns [content|null, indexAfter]. */
function readOptional(src, i) {
  let j = i
  while (src[j] === ' ' || src[j] === '\t') j++
  if (src[j] !== '[') return [null, i]
  let depth = 0
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++
    else if (src[k] === '}') depth--
    else if (src[k] === ']' && depth === 0) return [src.slice(j + 1, k), k + 1]
  }
  return [null, i]
}

/**
 * Up to `max` brace arguments. Arguments may be separated by spaces and one
 * line break (Jake's résumé puts them on separate lines), never a blank line.
 */
function readArgs(src, i, max = Infinity) {
  const args = []
  let j = i
  while (args.length < max) {
    let k = j
    let newlines = 0
    while (k < src.length && /\s/.test(src[k])) { if (src[k] === '\n') newlines++; k++ }
    if (src[k] !== '{' || newlines > 1) break
    const [content, after] = readGroup(src, k)
    args.push(content)
    j = after
  }
  return [args, j]
}

// TeX dimensions after \hrule, \vskip … ("height 0.7pt", "1.6pt plus 1fil")
const DIMEN_RE = /^(\s*(height|width|depth|plus|minus|to)?\s*-?[\d.]+\s*(pt|em|ex|cm|mm|in|bp|sp|pc|fil+)|\s*-?[\d.]*\s*\\[a-zA-Z]+skip)+/

function convert(src, ctx) {
  let out = ''
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '\\') {
      const next = src[i + 1]
      if (next === undefined) break
      if (next === '\\') { // line break \\ (optional * and [len])
        i += 2
        if (src[i] === '*') i++
        const [, after] = readOptional(src, i)
        i = after
        out += '\n'
        continue
      }
      if (ACCENTS[next] && !/[a-zA-Z]/.test(next)) {
        i += 2
        let base
        if (src[i] === '{') { const [g, after] = readGroup(src, i); base = convert(g, ctx); i = after } else { base = src[i] || ''; i++ }
        if (base === '\\i' || base === 'ı') base = 'i'
        out += (base.charAt(0) + ACCENTS[next] + base.slice(1)).normalize('NFC')
        continue
      }
      if (!/[a-zA-Z]/.test(next)) { out += SYMBOLS[next] ?? next; i += 2; continue }
      let j = i + 1
      while (j < src.length && /[a-zA-Z@]/.test(src[j])) j++
      let name = src.slice(i + 1, j)
      if (src[j] === '*') { name += '*'; j++ }
      const base = name.replace(/\*$/, '')
      i = j

      // Letter accents: \c{c}, \v{s}, \u{a}, \H{o}, \k{a}, \r{a}
      if (ACCENTS[base] && base.length === 1 && (src[i] === '{' || src[i] === ' ')) {
        while (src[i] === ' ') i++
        let ch
        if (src[i] === '{') { const [g, after] = readGroup(src, i); ch = convert(g, ctx); i = after } else { ch = src[i] || ''; i++ }
        out += (ch.charAt(0) + ACCENTS[base] + ch.slice(1)).normalize('NFC')
        continue
      }
      if (WORDS[base] !== undefined) {
        out += WORDS[base]
        if (src[i] === '{' && src[i + 1] === '}') i += 2 // \textbullet{}
        else if (/^[a-zA-Z]+$/.test(base) && src[i] === ' ') i++ // control word eats one space
        continue
      }
      if (BREAKS.has(base)) { out += '\n'; continue }
      if (GAPS.has(base)) { out += GAP; continue }
      if (['hrule', 'vrule', 'vskip', 'hskip', 'kern', 'vfill', 'vfil'].includes(base)) {
        const m = src.slice(i).match(DIMEN_RE)
        if (m) i += m[0].length
        if (base === 'hrule') out += '\n'
        continue
      }
      if (base === 'item') {
        const [label, after] = readOptional(src, i)
        i = after
        if (src[i] === '{' && src[i + 1] === '}') i += 2
        out += ctx.list === 'description' && label != null ? `\n${convert(label, ctx)}: ` : `\n• ${label ? convert(label, ctx) + ' ' : ''}`
        continue
      }
      if (base === 'begin') {
        const [[env = ''], after] = readArgs(src, i, 1)
        i = after
        const [, afterOpt] = readOptional(src, i)
        i = afterOpt
        const skip = ENV_ARGS[env] ?? 0
        if (skip) { const [, afterArgs] = readArgs(src, i, skip); i = afterArgs }
        if (LIST_ENVS.has(env)) ctx.lists.push(env)
        ctx.list = ctx.lists[ctx.lists.length - 1]
        out += '\n'
        continue
      }
      if (base === 'end') {
        const [[env = ''], after] = readArgs(src, i, 1)
        i = after
        if (LIST_ENVS.has(env)) ctx.lists.pop()
        ctx.list = ctx.lists[ctx.lists.length - 1]
        out += '\n'
        continue
      }
      if (base === 'href') {
        const [[url = '', text = ''], after] = readArgs(src, i, 2)
        i = after
        const shown = convert(text, ctx).trim()
        out += shown || url.replace(/^mailto:/, '')
        continue
      }
      if (base === 'url' || base === 'nolinkurl' || base === 'path') {
        const [[url = ''], after] = readArgs(src, i, 1)
        i = after
        out += url.replace(/\\([#%&_~$])/g, '$1')
        continue
      }
      if (base === 'social') {
        const [kind] = readOptional(src, i)
        const [, afterOpt] = readOptional(src, i)
        const [[id = ''], after] = readArgs(src, afterOpt, 1)
        i = after
        ctx.header.push((SOCIAL[kind] || '') + convert(id, ctx).trim())
        continue
      }
      if (PERSONAL[base] && (ctx.inPreamble || base !== 'title')) {
        const [, afterOpt] = readOptional(src, i)
        const [args, after] = readArgs(src, afterOpt)
        i = after
        if (args.length) ctx.header.push(PERSONAL[base](args.map((a) => convert(a, ctx).trim())))
        continue
      }
      if (DROP_ARGS[base] !== undefined) {
        const [, afterOpt] = readOptional(src, i)
        const [, after] = readArgs(src, afterOpt, DROP_ARGS[base])
        i = after
        if (/^(def|let)$/.test(base)) { // \def\foo{…} / \let\a\b
          const m = src.slice(i).match(/^\s*\\[a-zA-Z@]+(#\d)*\s*/)
          if (m) i += m[0].length
          if (base === 'def' && src[i] === '{') i = readGroup(src, i)[1]
          if (base === 'let') { const m2 = src.slice(i).match(/^\s*=?\s*\\[a-zA-Z@]+/); if (m2) i += m2[0].length }
        }
        if (/^(re)?newcommand|providecommand|DeclareRobustCommand$/.test(base)) {
          // \newcommand{\x}[2][opt]{body}: name was the first arg; skip [n][default]{body}
          let [, a1] = readOptional(src, i); [, a1] = readOptional(src, a1)
          const [, a2] = readArgs(src, a1, 1)
          i = a2
        }
        continue
      }
      if (DROP_FIRST[base] !== undefined) {
        const [, afterOpt] = readOptional(src, i)
        let j2 = afterOpt
        if (DROP_FIRST[base]) { const [, a] = readArgs(src, j2, DROP_FIRST[base]); j2 = a }
        const [, afterOpt2] = readOptional(src, j2)
        const [[text = ''], after] = readArgs(src, afterOpt2, 1)
        i = after
        out += convert(text, ctx)
        continue
      }
      if (HEADINGS.has(base)) {
        const [, afterOpt] = readOptional(src, i)
        const [[title = ''], after] = readArgs(src, afterOpt, 1)
        i = after
        out += `\n${convert(title, ctx).trim()}\n`
        continue
      }
      if (MACROS[base]) {
        const [n, fmt] = MACROS[base]
        const [args, after] = readArgs(src, i, n)
        i = after
        const conv = args.map((a) => convert(a, ctx).replace(/\s*\n\s*/g, ' ').trim())
        while (conv.length < n) conv.push('')
        out += `\n${fmt(conv).split('\n').map((l) => l.trim()).join('\n')}\n`
        continue
      }
      if (base === 'cventry') { // moderncv: 6 args; awesome-cv: 5 args
        const [args, after] = readArgs(src, i, 6)
        i = after
        const a = args.map((x) => convert(x, ctx).replace(/\s*\n\s*/g, ' ').trim())
        if (args.length >= 6) out += `\n${[a[1], a[2], a[3]].filter(Boolean).join(', ')}${a[0] ? ` (${a[0]})` : ''}${a[4] ? `\n${a[4]}` : ''}${a[5] ? `\n${a[5]}` : ''}\n`
        else out += `\n${[a[0], a[1], a[2]].filter(Boolean).join(', ')}${a[3] ? ` (${a[3]})` : ''}${a[4] ? `\n${a[4]}` : ''}\n`
        continue
      }
      // Anything else: style switches (\bfseries, \small …) print nothing;
      // commands with arguments (\textbf{…}, custom macros) print their text.
      const [, afterOpt] = readOptional(src, i)
      const [args, after] = readArgs(src, afterOpt)
      if (args.length) {
        i = after
        out += args.map((a) => convert(a, ctx)).join(args.length > 1 ? GAP : '')
      } else if (src[i] === ' ') {
        i++ // a control word eats the space after it
      }
      continue
    }
    if (c === '{') { const [g, after] = readGroup(src, i); out += convert(g, ctx); i = after; continue }
    if (c === '}') { i++; continue }
    if (c === '$') {
      const dbl = src[i + 1] === '$'
      const end = src.indexOf(dbl ? '$$' : '$', i + (dbl ? 2 : 1))
      const math = src.slice(i + (dbl ? 2 : 1), end < 0 ? src.length : end)
      out += convert(math.replace(/[\^_]\{([^}]*)\}/g, '$1').replace(/[\^_](\S)/g, '$1'), ctx)
      i = end < 0 ? src.length : end + (dbl ? 2 : 1)
      continue
    }
    if (c === '&') { out += GAP; i++; continue }
    if (c === '~') { out += ' '; i++; continue }
    if (c === '-' && src.startsWith('---', i)) { out += '—'; i += 3; continue }
    if (c === '-' && src.startsWith('--', i)) { out += '–'; i += 2; continue }
    if (c === '`' && src[i + 1] === '`') { out += '“'; i += 2; continue }
    if (c === "'" && src[i + 1] === "'") { out += '”'; i += 2; continue }
    if (c === '\n') {
      // A blank line ends a paragraph; a single line break is a space.
      let j = i + 1
      while (j < src.length && (src[j] === ' ' || src[j] === '\t')) j++
      if (src[j] === '\n') { out += '\n'; i = j + 1; while (i < src.length && /\s/.test(src[i])) i++; continue }
      out += ' '
      i++
      continue
    }
    out += c
    i++
  }
  return out
}

/** Does this file look like LaTeX? */
export function looksLikeLatex(text) {
  return /\\(documentclass|begin\{document\}|section\*?\{|resumeSubheading|cventry|item\b|textbf\{)/.test(text || '')
}

/**
 * Plain resume text from LaTeX source.
 * @param {string} source
 * @returns {string}
 */
export function latexToText(source) {
  const src = stripComments(String(source || '').replace(/\r\n?/g, '\n'))
  const begin = src.indexOf('\\begin{document}')
  const end = src.indexOf('\\end{document}')
  const preamble = begin >= 0 ? src.slice(0, begin) : ''
  const body = begin >= 0 ? src.slice(begin + '\\begin{document}'.length, end > begin ? end : undefined) : src

  const ctx = { lists: [], list: undefined, header: [], inPreamble: true }
  convert(preamble, ctx) // only collects \name, \email, \social … (moderncv / awesome-cv)
  const preambleHeader = ctx.header.splice(0)
  ctx.inPreamble = false
  const text = convert(body, ctx)
  const header = [...preambleHeader, ...ctx.header]

  const lines = text.split('\n')
    .map((l) => l.replace(GAP_BEFORE_PUNCT_RE, '').replaceAll(GAP, '  ').replace(/[ \t ]+/g, ' ').trim())
    .map((l) => l.replace(/^(• )+/, '• ').replace(/^•$/, ''))
  const out = []
  for (const l of [...header, ...lines]) {
    if (!l) { if (out.length && out[out.length - 1] !== '') out.push(''); continue }
    out.push(l)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
