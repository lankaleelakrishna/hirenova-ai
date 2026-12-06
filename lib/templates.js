// ─────────────────────────────────────────────────────────────────────────────
// Resume template catalogue (LaTeX).
//
// Every template is ATS-safe: one column, real text (no images, icons or
// tables), standard section headings, no hyphenation, and a PDF text layer
// that maps every glyph back to Unicode (\pdfgentounicode). Templates differ
// in layout (header + heading style), colour palette and font.
//
// The catalogue is generated: LAYOUTS × PALETTES, with the font rotating so
// neighbouring templates do not look alike. Ids are stable ("banner-navy").
//
//   layout.header   'left' | 'center' | 'banner' | 'banner-center' | 'topline' | 'center-rule'
//   layout.heading  'rule' | 'leader' | 'center' | 'bar' | 'shaded' | 'filled'
//                   | 'underline' | 'double' | 'smallcaps' | 'ruleabove' | 'boxed'
// ─────────────────────────────────────────────────────────────────────────────

/** Fonts available in every TeX Live / Overleaf installation (pdfLaTeX packages). */
export const FONTS = {
  lmodern: { name: 'Latin Modern', family: 'serif', css: '"Latin Modern Roman", "Computer Modern", Georgia, serif', word: 'Cambria', pkg: '\\usepackage{lmodern}', otf: 'Latin Modern Roman' },
  helvet: { name: 'Helvetica', family: 'sans', css: 'Helvetica, Arial, sans-serif', word: 'Arial', pkg: '\\usepackage{tgheros}\n\\renewcommand{\\familydefault}{\\sfdefault}', otf: 'TeX Gyre Heros' },
  termes: { name: 'Times', family: 'serif', css: '"Times New Roman", Times, serif', word: 'Times New Roman', pkg: '\\usepackage{tgtermes}', otf: 'TeX Gyre Termes' },
  pagella: { name: 'Palatino', family: 'serif', css: 'Palatino, "Palatino Linotype", "Book Antiqua", serif', word: 'Palatino Linotype', pkg: '\\usepackage{tgpagella}', otf: 'TeX Gyre Pagella' },
  charter: { name: 'Charter', family: 'serif', css: 'Charter, "Bitstream Charter", Georgia, serif', word: 'Georgia', pkg: '\\usepackage{XCharter}', otf: 'XCharter' },
  sourcesans: { name: 'Source Sans', family: 'sans', css: '"Source Sans Pro", "Source Sans 3", Arial, sans-serif', word: 'Calibri', pkg: '\\usepackage[default]{sourcesanspro}', otf: 'TeX Gyre Heros' },
  lato: { name: 'Lato', family: 'sans', css: 'Lato, "Segoe UI", Arial, sans-serif', word: 'Calibri', pkg: '\\usepackage[default]{lato}', otf: 'TeX Gyre Heros' },
  roboto: { name: 'Roboto', family: 'sans', css: 'Roboto, "Segoe UI", Arial, sans-serif', word: 'Arial', pkg: '\\usepackage[sfdefault]{roboto}', otf: 'TeX Gyre Heros' },
  libertine: { name: 'Libertine', family: 'serif', css: '"Linux Libertine", "Libertinus Serif", Georgia, serif', word: 'Georgia', pkg: '\\usepackage{libertine}', otf: 'TeX Gyre Pagella' },
  garamond: { name: 'EB Garamond', family: 'serif', css: '"EB Garamond", Garamond, Georgia, serif', word: 'Garamond', pkg: '\\usepackage{ebgaramond}', otf: 'TeX Gyre Termes' },
  carlito: { name: 'Carlito', family: 'sans', css: 'Carlito, Calibri, Arial, sans-serif', word: 'Calibri', pkg: '\\usepackage[sfdefault]{carlito}', otf: 'TeX Gyre Heros' },
  bonum: { name: 'Bookman', family: 'serif', css: '"Bookman Old Style", Bookman, Georgia, serif', word: 'Bookman Old Style', pkg: '\\usepackage{tgbonum}', otf: 'TeX Gyre Bonum' },
}

const FONT_ROTATION = ['lmodern', 'helvet', 'charter', 'sourcesans', 'pagella', 'lato', 'termes', 'roboto', 'libertine', 'carlito', 'garamond', 'bonum']

export const LAYOUTS = [
  { id: 'classic', name: 'Classic', desc: 'Name on the left, ruled section headings', header: 'left', heading: 'rule', sizes: 'normal' },
  { id: 'modern', name: 'Modern', desc: 'Headings followed by a thin line', header: 'left', heading: 'leader', sizes: 'normal' },
  { id: 'centered', name: 'Centered', desc: 'Centred header and centred headings', header: 'center', heading: 'center', sizes: 'normal' },
  { id: 'banner', name: 'Banner', desc: 'Colour band header with white text', header: 'banner', heading: 'rule', sizes: 'normal' },
  { id: 'spotlight', name: 'Spotlight', desc: 'Centred colour band, filled headings', header: 'banner-center', heading: 'filled', sizes: 'normal' },
  { id: 'sidebar', name: 'Side Bar', desc: 'Colour bar beside each heading', header: 'left', heading: 'bar', sizes: 'normal' },
  { id: 'shaded', name: 'Shaded', desc: 'Softly shaded heading strips', header: 'left', heading: 'shaded', sizes: 'normal' },
  { id: 'tech', name: 'Tech', desc: 'Short accent underline under headings', header: 'left', heading: 'underline', sizes: 'normal' },
  { id: 'elegant', name: 'Elegant', desc: 'Centred header, double-ruled headings', header: 'center', heading: 'double', sizes: 'normal' },
  { id: 'minimal', name: 'Minimal', desc: 'Small-caps headings, no lines, airy', header: 'left', heading: 'smallcaps', sizes: 'airy' },
  { id: 'compact', name: 'Compact', desc: 'Tight spacing — fits more on one page', header: 'left', heading: 'rule', sizes: 'compact' },
  { id: 'bold', name: 'Bold', desc: 'White text on solid heading bars', header: 'left', heading: 'filled', sizes: 'normal' },
  { id: 'executive', name: 'Executive', desc: 'Centred header over a rule, line-led headings', header: 'center-rule', heading: 'leader', sizes: 'normal' },
  { id: 'topline', name: 'Topline', desc: 'Accent line above the name and each heading', header: 'topline', heading: 'ruleabove', sizes: 'normal' },
]

// All dark enough for white text on them and for coloured headings on white.
export const PALETTES = [
  { id: 'black', name: 'Black', rgb: [0, 0, 0] },
  { id: 'charcoal', name: 'Charcoal', rgb: [55, 65, 81] },
  { id: 'navy', name: 'Navy', rgb: [15, 35, 85] },
  { id: 'blue', name: 'Royal Blue', rgb: [11, 63, 168] },
  { id: 'ocean', name: 'Ocean', rgb: [3, 105, 161] },
  { id: 'teal', name: 'Teal', rgb: [15, 118, 110] },
  { id: 'emerald', name: 'Emerald', rgb: [4, 120, 87] },
  { id: 'forest', name: 'Forest', rgb: [21, 94, 47] },
  { id: 'olive', name: 'Olive', rgb: [77, 94, 20] },
  { id: 'maroon', name: 'Maroon', rgb: [128, 20, 40] },
  { id: 'crimson', name: 'Crimson', rgb: [185, 28, 28] },
  { id: 'rust', name: 'Rust', rgb: [194, 65, 12] },
  { id: 'bronze', name: 'Bronze', rgb: [146, 84, 14] },
  { id: 'plum', name: 'Plum', rgb: [112, 26, 117] },
  { id: 'indigo', name: 'Indigo', rgb: [67, 56, 202] },
  { id: 'slate', name: 'Slate', rgb: [51, 65, 85] },
]

const SIZES = {
  normal: { pt: 11, margin: '1.6cm', nameSize: 'Huge', spacing: 1 },
  airy: { pt: 11, margin: '1.9cm', nameSize: 'Huge', spacing: 1.15 },
  compact: { pt: 10, margin: '1.2cm', nameSize: 'LARGE', spacing: 0.75 },
}

function buildCatalogue() {
  const out = []
  LAYOUTS.forEach((layout, li) => {
    PALETTES.forEach((palette, pi) => {
      const fontKey = FONT_ROTATION[(li * 5 + pi) % FONT_ROTATION.length]
      const font = FONTS[fontKey]
      const size = SIZES[layout.sizes]
      out.push({
        id: `${layout.id}-${palette.id}`,
        name: `${layout.name} ${palette.name}`,
        desc: `${layout.desc} · ${font.name}`,
        layout: layout.id,
        palette: palette.id,
        fontKey,
        family: font.family,
        accent: palette.rgb,
        header: layout.header,
        heading: layout.heading,
        align: layout.header.includes('center') ? 'center' : 'left',
        bodyPt: size.pt,
        margin: size.margin,
        nameSize: size.nameSize,
        spacing: size.spacing,
        compact: layout.sizes === 'compact',
      })
    })
  })
  return out
}

export const TEMPLATES = buildCatalogue()
export const DEFAULT_TEMPLATE = 'classic-navy'

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]))

export function getTemplate(id) {
  return BY_ID.get(id) || BY_ID.get(DEFAULT_TEMPLATE)
}
