import fs from 'fs'
import path from 'path'
import { extractResumeText } from '../../lib/extractText.js'

export const GENERATED = path.resolve('tests/fixtures/generated')
const EVIDENCE = path.resolve('tests/reports/evidence')

export const fixture = (name) => fs.readFileSync(path.join(GENERATED, name))
export const hasFixture = (name) => fs.existsSync(path.join(GENERATED, name))

/** Run a fixture file through the app's real text extraction (lib/extractText.js). */
export async function extractFixture(name) {
  const file = new File([fixture(name)], name)
  return extractResumeText(file)
}

/** Save evidence (extracted text, JSON findings) for the test report. */
export function evidence(name, content) {
  fs.mkdirSync(EVIDENCE, { recursive: true })
  fs.writeFileSync(path.join(EVIDENCE, name), typeof content === 'string' ? content : JSON.stringify(content, null, 2))
}
