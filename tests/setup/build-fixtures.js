// Vitest globalSetup: writes every synthetic resume to disk in each input
// format before the tests run, so the files can also be opened by hand.
// Output: tests/fixtures/generated/
import fs from 'fs'
import path from 'path'
import { RESUMES, byId, UNUSUAL_HEADINGS } from '../fixtures/resumes.js'
import {
  toText, toPdfSingle, toPdfTwoColumn, toPdfTables, toPdfMultiPage, toDocx, toDocxHeaderFooter, toDocxTables,
} from '../fixtures/render.js'

export const GENERATED = path.resolve('tests/fixtures/generated')

export default async function buildFixtures() {
  fs.rmSync(GENERATED, { recursive: true, force: true })
  fs.mkdirSync(GENERATED, { recursive: true })
  const write = (name, data) => fs.writeFileSync(path.join(GENERATED, name), data)

  for (const r of RESUMES) {
    write(`${r.id}.txt`, toText(r))
    write(`${r.id}.docx`, await toDocx(r))
    // jsPDF's built-in fonts cannot draw Telugu/Hindi, so no PDF for that one.
    if (r.id !== 'indic-text') write(`${r.id}.pdf`, toPdfSingle(r))
  }

  // Layout variations
  write('layout-two-column.pdf', toPdfTwoColumn(byId('experienced-software')))
  write('layout-tables.pdf', toPdfTables(byId('multi-education')))
  write('layout-multipage.pdf', toPdfMultiPage(byId('project-manager')))
  write('layout-unusual-headings.txt', toText(byId('fresher-objective'), UNUSUAL_HEADINGS))
  write('layout-unusual-headings.pdf', toPdfSingle(byId('fresher-objective'), UNUSUAL_HEADINGS))
  write('layout-docx-header-footer.docx', await toDocxHeaderFooter(byId('data-analyst')))
  write('layout-docx-tables.docx', await toDocxTables(byId('multi-education')))
}
