// Unicode support for the PDF renderer.
//
// jsPDF's built-in fonts (Helvetica, Times, Courier) can only print Latin-1.
// When a resume contains anything else (₹, Ś, Telugu, Hindi …) we embed the
// open-source Noto fonts from /public/fonts (SIL Open Font License, see
// public/fonts/OFL.txt) and draw each run of text with a font that has its
// glyphs. Characters are never deleted.
//
// Known limitation: jsPDF places glyphs one by one and does not apply
// OpenType shaping, so complex scripts (Telugu, Devanagari conjuncts and
// vowel signs) can look imperfect in the PDF even though the TEXT is complete
// and correct (copy/paste and ATS extraction return the exact characters).
// The Word (.docx) download is offered for these resumes because Word shapes
// them correctly.

const FONT_FILES = {
  latin: { family: 'NotoSans', normal: 'NotoSans-Regular.ttf', bold: 'NotoSans-Bold.ttf' },
  telugu: { family: 'NotoSansTelugu', normal: 'NotoSansTelugu-Regular.ttf', bold: 'NotoSansTelugu-Bold.ttf' },
  devanagari: { family: 'NotoSansDevanagari', normal: 'NotoSansDevanagari-Regular.ttf', bold: 'NotoSansDevanagari-Bold.ttf' },
}

const SCRIPT_RE = {
  telugu: /[ఀ-౿]/,
  devanagari: /[ऀ-ॿ꣠-ꣿ᳐-᳿]/,
}
// Danda / double danda and joiners are shared by Indic scripts: keep them with the surrounding run.
const NEUTRAL_RE = /[\s।॥‌‍]/

/** Purely typographic substitutions for the built-in fonts (no meaning change). */
const TYPOGRAPHIC = [[/[‘’‛]/g, "'"], [/[“”‟]/g, '"'], [/[–—−]/g, '-'], [/…/g, '...'], [/[•●▪]/g, '-']]
export function typographic(s) {
  let t = s || ''
  for (const [re, rep] of TYPOGRAPHIC) t = t.replace(re, rep)
  return t
}

/** True when a built-in Latin-1 font can print every character of the text. */
export function fitsBuiltInFont(s) {
  return /^[\x20-\x7E -ÿ]*$/.test(typographic(s).replace(/[\n\r]/g, ''))
}

/** Which scripts appear in the text (latin is always included). */
export function scriptsIn(s) {
  const out = new Set(['latin'])
  for (const [k, re] of Object.entries(SCRIPT_RE)) if (re.test(s)) out.add(k)
  return [...out]
}

function scriptOf(ch) {
  for (const [k, re] of Object.entries(SCRIPT_RE)) if (re.test(ch)) return k
  return NEUTRAL_RE.test(ch) ? null : 'latin'
}

/** Split text into [{ script, text }] runs. Neutral characters join the previous run. */
export function scriptRuns(s) {
  const runs = []
  for (const ch of s) {
    const sc = scriptOf(ch) || runs[runs.length - 1]?.script || 'latin'
    const last = runs[runs.length - 1]
    if (last && last.script === sc) last.text += ch
    else runs.push({ script: sc, text: ch })
  }
  return runs
}

// ── loading ──────────────────────────────────────────────────────────────────

const cache = new Map()

function toBase64(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** Fetch a font from /fonts (same origin, no third party). Cached per page load. */
export async function loadFontBase64(file) {
  if (!cache.has(file)) {
    cache.set(file, (async () => {
      const res = await fetch(`/fonts/${file}`)
      if (!res.ok) throw new Error(`Could not load font ${file}`)
      return toBase64(new Uint8Array(await res.arrayBuffer()))
    })())
  }
  try {
    return await cache.get(file)
  } catch (e) {
    cache.delete(file)
    throw e
  }
}

/** Register the Noto fonts needed for these scripts with a jsPDF document. */
export async function registerUnicodeFonts(doc, scripts) {
  for (const sc of scripts) {
    const f = FONT_FILES[sc]
    for (const style of ['normal', 'bold']) {
      doc.addFileToVFS(f[style], await loadFontBase64(f[style]))
      doc.addFont(f[style], f.family, style, undefined, 'Identity-H')
    }
  }
}

export const familyFor = (script) => FONT_FILES[script]?.family || FONT_FILES.latin.family
