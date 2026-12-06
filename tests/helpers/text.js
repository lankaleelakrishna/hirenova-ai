// Comparison helpers. Normalising only removes differences that do not change
// meaning (case, spacing, dash style, bullet characters).
export function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[•●▪■◦·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export const contains = (haystack, needle) => norm(haystack).includes(norm(needle))

/** Lines of a parsed section, joined, for "is X inside section Y" checks. */
export const sectionText = (parsed, key) =>
  (parsed.sections.find((s) => s.key === key)?.lines || []).join('\n')

/** Which section (key) a piece of text ended up in, or 'header' / null. */
export function whereIs(parsed, needle) {
  for (const s of parsed.sections) if (contains(s.lines.join(' '), needle)) return s.key
  if (contains((parsed.headerText || []).join(' '), needle)) return 'header'
  return null
}
