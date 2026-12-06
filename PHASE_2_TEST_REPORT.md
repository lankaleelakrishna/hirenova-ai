# Phase 2 Test Report — HireNova AI

**Date:** 5 December 2026
**Scope:** Testing and verification only. No application code was changed.
**Result:** 698 automated tests — **630 passed, 56 failed, 11 skipped, 1 to-do.** Every failure is a documented finding below; none is a broken test.

Re-run everything with `npm test` (about 10 seconds). Raw results: `tests/reports/results.json`. Evidence files: `tests/reports/evidence/`.

---

## 1. Testing environment

| Item | Value |
|---|---|
| OS | Windows 11, Node.js 26.14.0 |
| App | Next.js 14.2.3, JavaScript (no TypeScript) |
| Code under test | `lib/ats.js`, `lib/atsResume.js`, `lib/extractText.js`, `lib/templates.js` — **unmodified** |
| Browser libraries | The site loads pdf.js, mammoth and jsPDF from a CDN in the visitor's browser. The tests install the **same versions** (pdf.js 3.11.174, mammoth 1.6.0, jsPDF 2.5.1) and put them on `window`, so the real `lib/` code runs unchanged in Node. |
| Only test-side adapter | Mammoth's Node build accepts `{ buffer }`, the browser build `{ arrayBuffer }`. `tests/setup/env.js` converts the argument; the DOCX parsing logic is the same. |
| Network | No resume data is sent anywhere. Only `npm audit` (test B7) contacts the npm registry, and it sends package names, not data. |

**Files changed outside `tests/`:**
- `package.json`: 5 dev-only packages (`vitest`, `jspdf`, `pdfjs-dist`, `mammoth`, `docx`) and the `test` and `test:watch` scripts. Runtime dependencies are unchanged.
- `vitest.config.mjs`: new file.
- `.gitignore`: one new line ignoring regenerated fixtures.

## 2. Testing framework

**Vitest 5.1.2.** It runs the project's ES modules and extensionless imports (`./ats`) with no configuration changes to app code. Jest would have needed a Babel/ESM setup.

## 3. Test files created

| File | What it tests | Tests |
|---|---|---|
| `tests/integration/smoke.test.js` | The real extractor reads PDF and DOCX in Node | 2 |
| `tests/unit/parsing.test.js` | Name, contact, sections, entries for 12 resumes × 3 input formats | 424 |
| `tests/unit/scoring.test.js` | Same input → same score; score = sum of its breakdown | 25 |
| `tests/unit/known-bugs.test.js` | Reproductions of Phase 1 bugs B1–B7 | 20 |
| `tests/integration/formats.test.js` | Same resume via paste, PDF and DOCX | 11 |
| `tests/integration/layouts.test.js` | Risks A–F: two-column, multi-page, DOCX header, tables, unusual headings, rewrites | 24 |
| `tests/integration/templates.test.js` | 12 templates × 12 resumes, PDF read back | 144 |
| `tests/integration/preservation.test.js` | Original vs converted, fact by fact | 48 |

Supporting files:
- `tests/fixtures/resumes.js`: the dataset.
- `tests/fixtures/render.js`: turns the dataset into text, PDF and DOCX.
- `tests/setup/build-fixtures.js`: generates the files before each run.
- `tests/setup/env.js`: browser shims.
- `tests/helpers/`: extraction, conversion and comparison helpers.

## 4. Synthetic dataset

All names, emails (`@example.com`) and phone numbers (`+91 90000 110xx`) are fictional. Each resume is stored as structured "ground truth", so every fact can be checked individually.

| # | ID | Candidate type | Formats |
|---|---|---|---|
| 1 | `fresher-objective` | Fresher, objective paragraph with no heading | txt, pdf, docx |
| 2 | `experienced-software` | Experienced software developer | txt, pdf, docx |
| 3 | `customer-support` | Customer support executive (weak phrases on purpose) | txt, pdf, docx |
| 4 | `data-analyst` | Data analyst | txt, pdf, docx |
| 5 | `java-developer` | Java developer | txt, pdf, docx |
| 6 | `backend-developer` | Backend developer | txt, pdf, docx |
| 7 | `project-manager` | Project manager | txt, pdf, docx |
| 8 | `no-summary` | No professional summary | txt, pdf, docx |
| 9 | `no-experience` | Student, projects only | txt, pdf, docx |
| 10 | `multi-education` | 5 education entries | txt, pdf, docx |
| 11 | `duplicate-skills` | Skills listed twice ("React"/"react", "JavaScript" ×2) | txt, pdf, docx |
| 12 | `indic-text` | Telugu and Hindi text | txt, docx (**PDF not generated**, see below) |

**Layout variants:**
- two-column PDF
- table-based PDF
- table-based DOCX
- 2-page PDF with running header and "Page n of N" footer
- DOCX with name and contact in the Word page header
- unusual section headings (txt and PDF)

**Limitations of the dataset:**
- **The fixture PDFs are cleaner than real resumes.** They are machine-generated with jsPDF. PDFs exported from Word, Canva or Google Docs often have letter-by-letter positioning, ligatures and icon fonts. Real-world results are likely **worse** than the single-column numbers here. A second dataset of real exported PDFs (from consenting people, or recreated by hand) is recommended.
- **No Telugu/Hindi PDF.** jsPDF's built-in fonts can't draw Indic scripts. → **NOT TESTED**
- **Not covered:**
  - empty or corrupted PDFs, and password-protected PDFs → **NOT TESTED**
  - very long resumes (5+ pages) → **NOT TESTED**
  - scanned, image-only PDFs → **NOT TESTED**

## 5. Parsing results (`parsing.test.js`)

These are clean single-column resumes in 3 formats: 12 resumes × 3 formats = 36 combinations, of which 35 were run (the Telugu/Hindi PDF could not be generated).

| Check | txt | pdf | docx |
|---|---|---|---|
| Full name, email, phone | ✅ all | ✅ all | ✅ all |
| Skills in skills section | ✅ | ✅ | ✅ |
| Company, job title, dates in experience section | ✅ | ✅ | ✅ |
| Every bullet kept | ✅ | ✅ | ✅ |
| Education values present, entries kept separate | ✅ | ✅ | ✅ |
| Projects, certifications, languages, achievements | ✅ | ✅ | ✅ |
| Section order | ✅ | ✅ | ✅ |
| **Summary without a heading recognised as summary** | ❌ | ❌ | ❌ |

**Totals:** 409 passed, 3 failed, 11 skipped (no Indic PDF), 1 to-do.

**Finding P1 (confirmed):** a summary paragraph written without a heading is left in the header area. The scorer then reports "no summary" and gives 0 of the 5 summary points.

**Not implemented:** the parser only sorts **lines into sections**. It has no separate job title, company or date fields, so those were checked as "the text is in the experience section", not as extracted values (recorded as a to-do).

## 6. PDF vs DOCX vs pasted text (`formats.test.js`)

Pasted text and PDF gave **identical scores for all 11 resumes**. DOCX differed for 6 of them:

| Resume | Paste | PDF | DOCX | Part that differs (paste/pdf → docx) |
|---|---|---|---|---|
| fresher-objective | 82 | 82 | **77** | bullets 10 → 5 |
| experienced-software | 82 | 82 | **78** | length 6 → 2 |
| customer-support | 70 | 70 | **64** | bullets 10 → 5, action verbs 8 → 7 |
| backend-developer | 72 | 72 | **65** | action verbs 13 → 6 |
| project-manager | 86 | 86 | **81** | bullets 10 → 5 |
| multi-education | 69 | 69 | **59** | bullets 5 → 0, action verbs 8 → 3 |
| 5 others | equal | equal | equal | — |

**Causes (confirmed from the extracted text):**
- **F-DOCX-1:** mammoth's raw text drops Word's list bullets. The scorer can't see the bullets, so it gives fewer bullet points. The action-verb check then falls back to judging every long line, not just the bullets.
- **F-WORD-1:** pasted text and PDF count each "•" as a word, so word counts are inflated by the number of bullets. In `experienced-software` this moved the count across the 180-word line (181 vs 174), worth 4 points.

## 7. Reproduction of the 7 Phase 1 bugs (`known-bugs.test.js`)

| Bug | Test input | Expected | Actual | Result | File | Severity |
|---|---|---|---|---|---|---|
| **B1** Years, % and CGPA counted as achievements | Resume with no achievements; education has years, 68%, 85%, 9.2 CGPA | Measurable results 0/15 | **15/15** | ❌ Confirmed | `lib/ats.js` | High |
| B1 control | Resume with 5+ real metrics | 15/15 | 15/15 | ✅ | | |
| **B2** Short skill names match ordinary words | "I like to go to R&D meetings. Plan C was approved. Excel at teamwork…" | Go, R, C, Excel not found | **All 4 found** | ❌ Confirmed (4 tests) | `lib/ats.js` | High |
| B2 control | "Skills: Go, C, Excel" | found | found | ✅ | | |
| **B3** Unicode deleted | `తెలుగు సాహిత్యం / हिंदी` | unchanged | `"/"` | ❌ Confirmed | `lib/atsResume.js` | High |
| B3 | `Priya Śarma` | unchanged | `Priya arma` | ❌ Confirmed | `lib/atsResume.js` | High |
| B3 | Indic resume through the converter | Telugu and Hindi kept | removed | ❌ Confirmed | `lib/atsResume.js` | High |
| **B4** Headings not recognised | "EXPERIENCE & PROJECTS", "Skills Summary", "Internships & Training", "Academic Details" | detected | **not detected (all 4)** | ❌ Confirmed | `lib/ats.js` | Medium–High |
| B4 control | "Work Experience", "Technical Skills:", "Languages Known" | detected | detected | ✅ | | |
| **B5** Summary invented | `no-summary` resume | no summary added | "Data Analyst skilled in Excel, SQL, Power BI and Python." | ❌ Confirmed | `lib/atsResume.js` | Medium |
| **B6** Invented summary raises score | `no-summary`: original vs converted | section points unchanged | **20 → 25** (score 58 → 61) | ❌ Confirmed | `lib/atsResume.js` | Medium |
| **B7** Vulnerable dependencies | `npm audit --omit=dev` | 0 critical/high | **1 critical, 5 high** (next, postcss, zod) | ❌ Confirmed | `package.json` | High |

Evidence: `tests/reports/evidence/B1.json`, `B3-cleanText.json`, `B5.json`, `B6.json`, `B7.json`.

## 8. Additional parsing risks (`layouts.test.js`)

| Risk | Result | Evidence |
|---|---|---|
| **A. Two-column PDF** | ❌ **Confirmed bug.** Left and right columns are interleaved line by line, e.g. `meera.nair@example.com Software engineer with 7 years…`. The "CONTACT SUMMARY" heading line is not recognised, so the summary is lost, and job bullets are split by sidebar skills. 3 of 4 checks failed. Skills still landed in the skills section. | `A-two-column.txt` |
| **B. Multi-page PDF** | ❌ **Confirmed bug.** "Page 1 of 2", "Page 2 of 2" and "Lakshmi Pillai - Resume Confidential" ended up **inside Work Experience and Certifications**. The running header was taken as the person's **name**. Content crossing the page break stayed complete ✅. | `B-multipage.txt`, `B-multipage-leaks.json` |
| **C. DOCX page header** | ❌ **Confirmed bug.** The name, email and phone in the Word header are **completely missing** from the extracted text. Body text is fine. | `C-docx-header.txt` |
| **D. Tables** | ❌ **Confirmed for DOCX.** Every cell becomes its own line ("Qualification", "Institution", "Year"…), so rows lose their structure. All values are still present. ✅ **Not reproducible for PDF tables:** rows stayed on one line. | `D-layout-docx-tables.docx.txt`, `D-layout-tables.pdf.txt` |
| **E. Different input routes** | ❌ **Confirmed** for DOCX (see §6). PDF and paste are consistent. | `formats-comparison.json` |
| **F. Weak-phrase rewriting** | ❌ **Confirmed (2 issues).** "Helped new joiners learn…" became **"Supported new joiners learn…"**, which is ungrammatical. "Worked on email support…" became **"Contributed to email support…"**, which changes the claim. ✅ "Responsible for preparing…" → "Prepared…" is correct, and all numbers were kept. **Needs human review:** "Made" → "Created", "Did" → "Completed", "Was involved in" → "Contributed to". | `F-rewrites.json` |
| **Unusual headings in a full resume** | ❌ **Confirmed** (the effect of B4). The company ended up in the header; skills, degree and certification all ended up under **Projects**. Only 3 sections were found. | `unusual-headings-*.json` |

## 9. 12-template comparison (`templates.test.js`)

144 conversions: 12 templates × 12 resumes, each drawn with the real code and read back with the real extractor.

| Template | Resumes | Text selectable | Missing text | Sections out of order | Duplicate lines | Telugu/Hindi lost |
|---|---|---|---|---|---|---|
| classic | 12 | ✅ | 0 | 0 | 0 | 1 |
| modern | 12 | ✅ | 0 | 0 | 0 | 1 |
| corporate | 12 | ✅ | 0 | 0 | 0 | 1 |
| executive | 12 | ✅ | 0 | 0 | 0 | 1 |
| elegant | 12 | ✅ | 0 | 0 | 0 | 1 |
| bold | 12 | ✅ | 0 | 0 | 0 | 1 |
| tech | 12 | ✅ | 0 | 0 | 0 | 1 |
| fresher | 12 | ✅ | 0 | 0 | 0 | 1 |
| royal | 12 | ✅ | 0 | 0 | 0 | 1 |
| sunset | 12 | ✅ | 0 | 0 | 0 | 1 |
| minimal | 12 | ✅ | 0 | 0 | 0 | 1 |
| compact | 12 | ✅ | 0 | 0 | 0 | 1 |

**132 passed, 12 failed.** The 12 failures are B3 (Unicode) once per template. **All 12 templates behave identically:** every PDF contains exactly what the converter decided to write, in order, with no duplicates.

**Not tested:** every converted resume fit on 1 page, so page breaks inside templates (long resumes) were **NOT TESTED**. The colour-band headers (Corporate, Royal) were read back correctly.

## 10. Content preservation, original vs converted (`preservation.test.js`)

Each resume was pasted, converted with the Modern template, and the PDF read back. The template doesn't matter, as §9 shows. 341 individual facts were checked: name, contacts, summary, each skill, title, company, dates, bullet, degree, institution, year, score, certification, language and achievement.

| Resume | Facts | Missing | Reworded bullets | Added by converter | Numbers lost | Score before → after |
|---|---|---|---|---|---|---|
| fresher-objective | 34 | 0 | 0 | — | 0 | 82 → 87 |
| experienced-software | 31 | 0 | 0 | — | 0 | 82 → 82 |
| customer-support | 30 | 0 | **3** | skill "SLA" | 0 | 70 → 77 |
| data-analyst | 24 | 0 | 0 | skill "Dashboards" | 0 | 83 → 83 |
| java-developer | 24 | 0 | 0 | skill **"Oracle"** | 0 | 80 → 80 |
| backend-developer | 24 | 0 | 0 | — | 0 | 72 → 72 |
| project-manager | 27 | 0 | 0 | — | 0 | 86 → 86 |
| no-summary | 16 | 0 | 0 | **invented summary** | 0 | 58 → 61 |
| no-experience | 28 | 0 | 0 | — | 0 | 77 → 77 |
| multi-education | 35 | 0 | 0 | — | 0 | 69 → 69 |
| duplicate-skills | 19 | 0 | 0 | skill **"Accessibility"** | 0 | 64 → 64 |
| indic-text | 21 | **5** | 0 | — | 0 | 63 → 65 |

**Findings:**
- **C1. Skills the candidate never listed are added (confirmed).**
  - "Oracle" came from the *Oracle certification*. It's a certificate, not an Oracle database skill: a **false claim**.
  - "Accessibility" came from "Lighthouse accessibility score".
  - "SLA" and "Dashboards" are words that appear in the resume, but the candidate didn't list them as skills.
  - 5 of 12 resumes are affected.
- **C2. Invented summary** (= B5).
- **C3. Telugu and Hindi deleted** (= B3): the summary, 1 bullet, the degree name and 2 languages.
- **C4. Rewording:** 3 bullets reworded, 2 of them wrongly (see §8 F).
- **What works:** apart from the Indic resume, **no fact, date, company, education entry or number was lost** in any resume. Duplicate skills ("React"/"react") were correctly merged.
- **Score caution:** 3 score increases come from content changes, not formatting.
  - customer-support: from the rewrites.
  - no-summary: from the invented summary.
  - fresher-objective: the existing paragraph got a heading, which is legitimate.

  A higher score is therefore not proof of a better conversion.

## 11. Security findings (read-only; no secret values shown)

| Area | Finding | Risk | Recommended action |
|---|---|---|---|
| **Server dependencies** | `npm audit` (production): **next 14.2.3 critical**, postcss and zod high | High | Upgrade Next.js to a patched release in a separate step, with this test suite as the safety net |
| **pdf.js 3.11.174 (CDN, runs on visitors' devices)** | Known advisory: arbitrary JavaScript execution when opening a malicious PDF (affects ≤ 4.1.392). The site opens user-chosen PDFs. | Medium: the attacker would have to get the victim to upload the malicious file themselves | Upgrade the CDN version, or pass `isEvalSupported: false` to `getDocument` |
| **jsPDF 2.5.1 (CDN)** | Advisories: ReDoS, DoS, path traversal, AcroForm JS injection | Low–Medium: the site only draws plain text, no forms or file paths | Upgrade the CDN version |
| **mammoth 1.6.0 (CDN)** | Directory-traversal advisory, which affects Node file access | Low: the site runs it in the browser | Upgrade the CDN version |
| **Resume upload** | Checked by file **extension** only (`.pdf` / `.docx`) plus a 10 MB limit, in the browser. There's no file-signature check. Bad files fail inside pdf.js or mammoth with a generic message. | Low: nothing is uploaded to a server | Check the file signature (`%PDF`, `PK`) for clearer error messages |
| **Admin image upload** | Type taken from the browser-reported MIME type; 4 MB limit; file names sanitised; random suffix | Low | Check image signature bytes server-side |
| **Admin login** | Signed httpOnly cookie, `secure` in production, `sameSite=strict`; wrong password waits 1 second. **No real rate limiting.** | Medium | Add per-IP attempt limiting |
| **Payment** | No server-side Razorpay verification; the "paid" state lives in the browser's session storage and can be faked | High (revenue) | Add a small server endpoint to create the order and verify the signature |
| **Security headers** | `next.config.js` sets no security headers (no CSP, X-Frame-Options, etc.) | Medium | Add a basic header set |
| **Environment variables** | Names only: `.env.local` holds `ADMIN_PASSWORD`. `.env.example` lists `NEXT_PUBLIC_RAZORPAY_KEY_ID` (public by design), `NEXT_PUBLIC_BASE_URL`, `ADMIN_PASSWORD`, `BLOB_READ_WRITE_TOKEN`. `.env*` files are git-ignored. **No secrets in code.** | OK | — |
| **Version control** | The project is **not a Git repository** | High (process) | `git init` and commit before Phase 3 |

## 12. Pass/fail statistics (actual run)

| Suite | Passed | Failed | Skipped | To-do |
|---|---|---|---|---|
| smoke | 2 | 0 | 0 | 0 |
| parsing | 409 | 3 | 11 | 1 |
| scoring | 25 | 0 | 0 | 0 |
| known bugs (B1–B7) | 5 | 15 | 0 | 0 |
| formats | 5 | 6 | 0 | 0 |
| layouts (A–F) | 10 | 14 | 0 | 0 |
| templates | 132 | 12 | 0 | 0 |
| preservation | 42 | 6 | 0 | 0 |
| **Total** | **630** | **56** | **11** | **1** |

**What the 56 failures are:**
- 15 B1–B7 reproductions
- 3 summary with no heading (P1)
- 6 DOCX scoring differences
- 14 layout risks
- 12 Unicode, once per template
- 6 preservation findings

**Also verified:**
- 10 repeated runs of each resume gave identical scores.
- Every score equals the sum of its breakdown parts.
- The app still serves `/`, `/scan`, `/admin` and `/api/ads` (HTTP 200).
- No file under `lib/`, `app/` or `components/` was modified.

## 13. Recommended priorities for Phase 3

Ordered by harm to users, then effort. Each fix gets its failing tests turned green, with the rest of the suite as a regression check.

1. **Stop adding content the candidate didn't write (B5, B6, C1).** Remove the invented summary and the auto-added skills, or offer them as suggestions the user must accept. This is the highest trust risk.
2. **Keep Unicode text (B3, C3).** Stop deleting non-Latin characters. The PDF needs an embedded Unicode font (e.g. Noto Sans plus Noto Sans Telugu/Devanagari). Indic script shaping in jsPDF needs a feasibility check first.
3. **Score accuracy (B1, B2, F-WORD-1, P1).**
   - Count only achievement numbers (not years or grades).
   - Use whole-skill matching rules for short names.
   - Don't count bullet symbols as words.
   - Recognise an unheaded summary.
4. **Input routes (F-DOCX-1, C, D).** Read DOCX bullets and Word header/footer text, and keep table rows together. All 3 routes should then give the same score.
5. **Layouts (A, B, B4).** Detect columns by x-position before building lines, remove repeated header/footer lines on multi-page PDFs, and widen the heading list.
6. **Rewrites (F).** Fix "Helped X learn" and "Worked on → Contributed to". Show rewrites to the user before download.
7. **Security (separate steps).** `git init` first. Then upgrade Next.js and the CDN libraries (pdf.js, jsPDF, mammoth). Then add server-side payment verification, admin login rate limiting and security headers.
8. **Test coverage gaps.** Add corrupted, encrypted and scanned PDFs, 5+ page resumes, and real exported resumes from Word, Canva and Google Docs.
