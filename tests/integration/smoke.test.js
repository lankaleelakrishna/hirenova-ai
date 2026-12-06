// Proves the test environment runs the real app code end to end.
import { describe, it, expect } from 'vitest'
import { extractFixture } from '../helpers/io.js'

describe('test environment', () => {
  it('reads a PDF through lib/extractText.js (pdf.js 3.11.174)', async () => {
    const text = await extractFixture('experienced-software.pdf')
    expect(text).toContain('MEERA NAIR')
  })
  it('reads a DOCX through lib/extractText.js (mammoth 1.6.0)', async () => {
    const text = await extractFixture('experienced-software.docx')
    expect(text).toContain('Meera Nair')
  })
})
