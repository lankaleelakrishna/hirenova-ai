// ─────────────────────────────────────────────────────────────────────────────
// Resume templates for the paid ATS-friendly PDF.
//
// Every template stays ATS-safe: one column, real selectable text, standard
// headings, no tables, images or icons. They differ only in font, colour,
// alignment, header and heading style.
//
//   font     'helvetica' | 'times'
//   accent   [r, g, b] colour of name / headings
//   align    'left' | 'center'  (header alignment)
//   header   'plain' | 'band'   (band = coloured strip with white text)
//   heading  'rule' | 'bar' | 'center' | 'plain' | 'double' | 'shaded' | 'underline'
// ─────────────────────────────────────────────────────────────────────────────

export const TEMPLATES = [
  { id: 'classic', name: 'Classic', desc: 'Black & white, the safe choice', font: 'helvetica', accent: [0, 0, 0], align: 'left', header: 'plain', heading: 'rule', nameSize: 20, bodySize: 10.5, spacing: 1 },
  { id: 'modern', name: 'Modern Blue', desc: 'Clean with a blue accent', font: 'helvetica', accent: [11, 63, 168], align: 'left', header: 'plain', heading: 'rule', nameSize: 22, bodySize: 10.5, spacing: 1 },
  { id: 'corporate', name: 'Corporate', desc: 'Navy header band, bold & professional', font: 'helvetica', accent: [15, 35, 85], align: 'left', header: 'band', heading: 'rule', nameSize: 22, bodySize: 10.5, spacing: 1 },
  { id: 'executive', name: 'Executive', desc: 'Serif font, centred header', font: 'times', accent: [20, 20, 20], align: 'center', header: 'plain', heading: 'center', nameSize: 21, bodySize: 11, spacing: 1 },
  { id: 'elegant', name: 'Elegant', desc: 'Serif with maroon double lines', font: 'times', accent: [128, 20, 40], align: 'left', header: 'plain', heading: 'double', nameSize: 22, bodySize: 11, spacing: 1 },
  { id: 'bold', name: 'Bold Accent', desc: 'Teal side bars on headings', font: 'helvetica', accent: [15, 118, 110], align: 'left', header: 'plain', heading: 'bar', nameSize: 22, bodySize: 10.5, spacing: 1 },
  { id: 'tech', name: 'Tech', desc: 'Indigo, short underlines - for IT roles', font: 'helvetica', accent: [79, 70, 229], align: 'left', header: 'plain', heading: 'underline', nameSize: 22, bodySize: 10.5, spacing: 1 },
  { id: 'fresher', name: 'Fresher', desc: 'Green shaded headings, friendly', font: 'helvetica', accent: [21, 128, 61], align: 'left', header: 'plain', heading: 'shaded', nameSize: 21, bodySize: 10.5, spacing: 1 },
  { id: 'royal', name: 'Royal', desc: 'Purple header band, serif', font: 'times', accent: [91, 33, 182], align: 'center', header: 'band', heading: 'center', nameSize: 22, bodySize: 11, spacing: 1 },
  { id: 'sunset', name: 'Sunset', desc: 'Warm orange shaded headings', font: 'helvetica', accent: [194, 65, 12], align: 'left', header: 'plain', heading: 'shaded', nameSize: 22, bodySize: 10.5, spacing: 1 },
  { id: 'minimal', name: 'Minimal', desc: 'Centred & airy, no lines', font: 'helvetica', accent: [71, 85, 105], align: 'center', header: 'plain', heading: 'plain', nameSize: 21, bodySize: 10.5, spacing: 1.1 },
  { id: 'compact', name: 'Compact', desc: 'Fits more on one page', font: 'helvetica', accent: [55, 65, 81], align: 'left', header: 'plain', heading: 'plain', nameSize: 18, bodySize: 9.5, spacing: 0.8 },
]

export function getTemplate(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0]
}
