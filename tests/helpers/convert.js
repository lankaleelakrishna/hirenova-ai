import { buildAtsResume, generateAtsPdf } from '../../lib/atsResume.js'
import { extractResumeText } from '../../lib/extractText.js'

/**
 * The paid flow end to end: build the ATS resume, draw the PDF with the given
 * template, then read the PDF back with the site's own extractor.
 */
export async function convertAndExtract(text, role, templateId = 'modern') {
  const model = buildAtsResume(text, role)
  const doc = await generateAtsPdf(model, templateId)
  const bytes = Buffer.from(doc.output('arraybuffer'))
  const extracted = await extractResumeText(new File([bytes], 'converted.pdf'))
  return { model, bytes, pages: doc.getNumberOfPages(), text: extracted }
}
