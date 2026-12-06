import { buildAtsResume } from '../../lib/atsResume.js'
import { generateAtsLatex } from '../../lib/atsLatex.js'
import { extractResumeText } from '../../lib/extractText.js'
import { DEFAULT_TEMPLATE } from '../../lib/templates.js'

/**
 * The paid flow end to end: build the ATS resume, write the LaTeX with the
 * given template, then read the .tex back with the site's own upload path
 * (extractResumeText → latexToText), exactly as if the candidate uploaded it.
 * Real pdfLaTeX/LuaLaTeX compilation is covered by tests/latex/compile.test.js.
 */
export async function convertAndExtract(text, role, templateId = DEFAULT_TEMPLATE) {
  const model = buildAtsResume(text, role)
  const { tex, engine } = generateAtsLatex(model, templateId)
  const extracted = await extractResumeText(new File([tex], 'converted.tex'))
  return { model, tex, engine, text: extracted }
}
