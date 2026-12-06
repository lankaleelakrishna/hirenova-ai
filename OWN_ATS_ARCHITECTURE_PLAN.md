# HireNova AI: Our Own ATS Engine
## Phase 0 — Architecture Plan

**Status:** Proposal for review. No application code has been changed.
**Date:** 5 December 2026
**Inputs:**
- the actual repository, inspected today
- `PHASE_2_TEST_REPORT.md`: 698 executed tests with evidence

---

## How to read this document

| Marker | Meaning |
|---|---|
| **Fact** | Verified in the code or by an executed test |
| **Proposal** | My recommendation; needs your approval |
| **Decision needed** | A product or business choice only you can make (collected in §14) |
| **Estimate** | A judgement, not a measurement |

---

## 1. Current architecture (Fact)

```
                       ┌────────────────────────── VISITOR'S BROWSER ───────────────────────────┐
                       │                                                                         │
 Resume file ─────────►│ app/scan/page.js                                                        │
 (PDF / DOCX)          │   │  checks: extension .pdf/.docx, size ≤ 10 MB                          │
 or pasted text        │   ▼                                                                     │
                       │ lib/extractText.js ──loads from cdnjs──► pdf.js 3.11.174 / mammoth 1.6.0 │
                       │   │  PDF: groups text by y-position into lines (no columns, no headers) │
                       │   │  DOCX: mammoth.extractRawText (drops bullets, tables, Word header)  │
                       │   ▼ plain text                                                           │
 "Job role" (1 line) ─►│ lib/ats.js                                                              │
                       │   parseResume()   → name, contact, lines grouped by heading             │
                       │   analyzeResume() → ONE score 5–98 (7 parts, fixed weights)            │
                       │   │                                                                     │
                       │   ▼ shown free                                                          │
                       │ Result card ── "Pay ₹49" ──► Razorpay checkout (checkout.js)             │
                       │                                │ payment id returned to browser          │
                       │                                ▼ (not verified anywhere)                 │
                       │ lib/atsResume.js  buildAtsResume() → rewrites, adds skills/summary      │
                       │                   generateAtsPdf() ──► jsPDF 2.5.1 (cdnjs)              │
                       │ lib/templates.js  12 templates  ──► PDF download                        │
                       └─────────────────────────────────────────────────────────────────────────┘

                       ┌──────────────── NEXT.JS SERVER (Vercel) ────────────────┐
 Admin ───────────────►│ /admin  (noindex)                                        │
                       │ /api/admin/login|session|ads|upload  (HMAC cookie)       │
                       │ lib/server/adminAuth.js, lib/server/adStore.js           │──► Vercel Blob
 Visitors ────────────►│ /api/ads, /api/ads/image/[name]   (public, read-only)    │    (.local-ads/ in dev)
                       └──────────────────────────────────────────────────────────┘
```

**Facts that shape the design:**
- **Resumes never touch the server today.** The privacy policy (`app/privacy/page.js`) and the home-page FAQ both promise this. Any change to it is a **product and legal decision**, not just a technical one.
- **The ATS engine is a single file of about 400 lines** (`lib/ats.js`). It uses hand-written keyword lists (20 role lists plus a general pool) and plain regular expressions. There is no notion of evidence, confidence or a job description.
- **There is no job-description input.** "Job role" is a free-text line matched against 20 hard-coded role lists by substring. For example, "java" also matches "javascript developer".
- **The paid feature runs entirely in the browser.** All converter code ships to every visitor, so the ₹49 payment can be bypassed by anyone who opens developer tools. No server-side check can fully prevent that while the PDF is built client-side.
- **`.gitconfig` and `.emergent/emergent.yml`** contain the identity of the tool that originally generated the project (`emergent-agent-e1`). The project is **not a git repository**.

## 2. Existing feature inventory (Fact)

| Area | Feature | Where | Status |
|---|---|---|---|
| Marketing | Home, contact, privacy, terms, refund pages, sitemap, robots | `app/*` | Working |
| Scan | Upload PDF/DOCX or paste text; optional job role | `app/scan/page.js` | Working |
| Extraction | PDF (pdf.js), DOCX (mammoth), from CDN | `lib/extractText.js`, `lib/loadScript.js` | Working; layout gaps (§3) |
| Scoring | One ATS score, 7 parts, strengths/weaknesses/recommendations | `lib/ats.js` | Working; accuracy gaps (§3) |
| Conversion | ATS-friendly resume model, bullet rewrites, skills merge | `lib/atsResume.js` | Working; integrity gaps (§3) |
| Templates | 12 PDF templates with thumbnails and picker | `lib/templates.js`, `components/TemplatePicker.jsx` | Working; all 12 verified identical in content |
| Payment | Razorpay checkout ₹49; dev "simulate payment" | `lib/payment.js`, `lib/config.js` | Working; no verification |
| Ads | Admin login, ad editor, image/logo upload, 3 placements | `app/admin`, `app/api/*`, `lib/ads.js`, `lib/server/*` | Working |
| Support | WhatsApp button | `components/WhatsAppButton.jsx` | Working |
| Tests | 698 automated tests (Vitest) | `tests/` | 630 pass; 56 fail, and every failure is a documented finding |

**Everything above must keep working through the migration** (§11).

## 3. Limitations of the current ATS engine (Fact, from Phase 2 evidence)

| # | Limitation | Evidence | Effect on users |
|---|---|---|---|
| L1 | ATS compatibility and job fit are **mixed into one score** | `analyzeResume`: "keywords" is 15 of the 100 points | The score means neither thing clearly |
| L2 | **No job description**: keywords come from 20 fixed role lists | `ROLE_KEYWORDS` | Can't say "this job needs X and you show X" |
| L3 | Years, % and CGPA counted as achievements | B1: 0 achievements → 15/15 | Inflated scores |
| L4 | Short skill names match ordinary words | B2: "go", "R&D", "Plan C", "Excel at" | False keyword matches |
| L5 | No evidence or confidence for any result | — | Results can't be explained or corrected |
| L6 | Fixed heading list; unusual headings missed | B4 | Sections misplaced, so the score is wrong |
| L7 | Unheaded summary not recognised | P1 | Wrong "no summary" penalty |
| L8 | Two-column PDF interleaved; running headers/footers leak into sections | Risks A and B | Garbled content and a wrong name |
| L9 | DOCX: Word page header ignored; list bullets dropped; table cells split | Risks C, D and E | Lost contact details; DOCX scores 4–10 points lower than PDF |
| L10 | Bullet glyphs counted as words | F-WORD-1 | Length score shifts |
| L11 | Converter **adds content**: invented summary, skills the candidate didn't list | B5, B6, C1 | False claims on a candidate's resume |
| L12 | Converter **deletes non-Latin text** | B3 | Telugu and Hindi content lost |
| L13 | Automatic rewrites can change meaning or grammar | Risk F | Misrepresentation |
| L14 | No structured experience: no job title, company or date fields; no total experience | parsing to-do | No experience matching possible |
| L15 | Score clamped to 5–98; labels like "Excellent" imply hiring predictions | `analyzeResume` | Overclaims |
| L16 | Old dependencies with advisories (next, pdf.js, jsPDF); libraries loaded from CDN without integrity checks | B7 | Security exposure |

**Worth keeping:**
- the section alias lists
- the action-verb list and its verb-form handling
- the `joinWrapped` logic
- the pdf.js line grouping
- the 12 template definitions and the renderer's layout code

These move into the new engine; they aren't thrown away.

## 4. Proposed architecture (Proposal)

### 4.1 Guiding principles

1. **Local first.** The core engine is pure JavaScript with no network calls. It runs the same way in the browser and in Node, so it can be tested in Node, run in the browser to keep today's privacy promise, and later run on a server if you decide to.
2. **Evidence or nothing.** Every extracted field and every score contribution carries the source text it came from. If no evidence exists, the result is "not demonstrated" or "insufficient evidence", never a guess.
3. **Two scores, never blended:** ATS Compatibility and Job Match (§8).
4. **Configuration is data.** Skill taxonomy, heading aliases and scoring weights live in versioned data files with their reasoning written next to them, not inside code.
5. **The candidate is the author.** The converter may only re-layout what the candidate wrote. Every change to wording is a suggestion the candidate approves.
6. **Optional means optional.** OCR, embeddings and LLM explanations are add-ons. The product must be complete without them.

### 4.2 Engine components

```
                ┌───────────────────────────────────────────────────────────────┐
  File / text ─►│ A. DOCUMENT ENGINE                                            │
                │   pdf  → positioned text items → column detection → reading   │
                │          order → repeated header/footer removal → lines       │
                │   docx → body + Word header/footer + lists + tables (rows)    │
                │   txt  → normalised Unicode (NFC), glyph cleanup              │
                │   output: Document { pages, blocks[{text, kind, page, box}],  │
                │                      warnings[] }                             │
                │   [optional] OCR module for image-only PDFs                   │
                └──────────────┬────────────────────────────────────────────────┘
                               ▼
                ┌───────────────────────────────────────────────────────────────┐
                │ B. RESUME EXTRACTION ENGINE                                   │
                │   sections (aliases + layout cues + content cues)             │
                │   contact · summary · experience entries (title, company,     │
                │   dates, bullets) · education · certs · projects · languages  │
                │   output: ResumeProfile — every field =                       │
                │     { value, evidence[{text, blockId}], confidence, warnings }│
                └──────────────┬──────────────────────────────┬─────────────────┘
                               │                              │
   Job description text ──┐    │                              │
                          ▼    ▼                              │
                ┌──────────────────────────┐   ┌──────────────┴──────────────┐
                │ C. JD ANALYSIS ENGINE    │   │ D. SKILL INTELLIGENCE       │
                │  title, seniority,       │◄─►│  taxonomy (data files)      │
                │  required vs preferred,  │   │  aliases, ambiguity rules,  │
                │  min/max years, degree,  │   │  context checks, categories │
                │  certs, responsibilities │   │  (language/framework/tool/  │
                │  → JobProfile + evidence │   │   platform/soft/domain)     │
                └────────────┬─────────────┘   └──────────────┬──────────────┘
                             │                                │
                             ▼                                ▼
                ┌───────────────────────────────────────────────────────────────┐
                │ E. EXPERIENCE & EDUCATION EVALUATION                          │
                │   date ranges → total / relevant months (overlaps merged),    │
                │   gaps reported as information (never penalised),             │
                │   role relevance, seniority signals, degree level             │
                └──────────────┬────────────────────────────────────────────────┘
                               ▼
                ┌──────────────────────────────┐  ┌──────────────────────────────┐
                │ F1. ATS COMPATIBILITY SCORE  │  │ F2. JOB MATCH SCORE          │
                │  (no JD needed)              │  │  (only when a JD is given)   │
                └──────────────┬───────────────┘  └──────────────┬───────────────┘
                               └────────────┬────────────────────┘
                                            ▼
                ┌───────────────────────────────────────────────────────────────┐
                │ G. EXPLANATION & RECOMMENDATION ENGINE                        │
                │   per-component reasons + evidence; facts vs suggestions vs   │
                │   uncertain inferences; candidate can correct parsed fields   │
                └──────────────┬────────────────────────────────────────────────┘
                               ▼
                ┌───────────────────────────────────────────────────────────────┐
                │ H. CONVERTER (integrity-guarded)                              │
                │   ResumeProfile → layout model (no new content) →             │
                │   suggestions list (opt-in) → integrity check → 12 templates  │
                │   → Unicode-capable PDF (and DOCX)                            │
                └───────────────────────────────────────────────────────────────┘
```

### 4.3 Key design decisions

**Skill matching (D).** These rules apply in order, and each match records which rule fired:
1. Exact canonical name (`PostgreSQL`).
2. Configured alias (`Postgres` → `PostgreSQL`, `ReactJS` → `React`, `Nest.js` → `NestJS`).
3. **Ambiguous names** have a guard in the taxonomy:
   - `Go`, `R`, `C` and `Excel` are accepted only inside a skills section, in a tech list (`Go, Rust, Docker`), or with a qualifier (`Golang`, `R programming`, `MS Excel`).
   - `JS` and `TS` are accepted as tokens, never inside words.
   - `Node` is accepted only next to tech context (`Node.js`, `Node + Express`), never "network node".
4. Negative contexts reject matches, for example "Oracle Certified" is a certification, not the Oracle skill, and "Excel at teamwork".

A match found in the skills list alone counts as "listed". A match found in experience or project bullets counts as "**demonstrated**", which is stronger evidence. Both are shown to the user.

**Experience dates (E).** Parse `MMM YYYY`, `MM/YYYY`, `YYYY` and `Present`/`Current`/`Till date`:
- Merge overlapping ranges.
- Report year-only dates with **lower confidence**.
- Report gaps longer than 6 months as information, with **no penalty**.

**Unparseable data never becomes a penalty.** If dates can't be read, the experience component shows "insufficient evidence" and is left out of the score, with a visible coverage note (§8.3).

## 5. Recommended module structure (Proposal)

All new code goes under `lib/engine/`. Existing files stay in place until each is replaced (§11).

```
lib/engine/
  index.js                    public API: analyze({ document | text, jobDescription?, options })
  version.js                  ENGINE_VERSION, SCORING_CONFIG_VERSION (shown in every report)
  document/
    index.js                  toDocument(file | text) → Document
    pdf.js                    pdf.js adapter (positions, fonts, pages)
    pdfLayout.js              column detection, reading order, header/footer removal
    docx.js                   body + header/footer + lists + tables
    text.js                   Unicode NFC, glyph/bullet normalisation, whitespace
    ocr.js                    [optional, Phase 9+] lazy-loaded, off by default
  extract/
    sections.js               heading detection (aliases + layout + content cues)
    contact.js  summary.js  experience.js  education.js
    certifications.js  projects.js  languages.js
    dates.js                  date-range parsing and normalisation
    evidence.js               Field type: { value, evidence, confidence, warnings }
  skills/
    taxonomy/*.json           data: canonical, aliases, category, ambiguity guard, negatives
    taxonomy.js               loader and validation
    matcher.js                rule-ordered matching with match reasons
  jd/
    analyzeJd.js              JobProfile: title, seniority, required/preferred, years, education
    requirementCues.js        "must", "required", "nice to have", "preferred", "bonus" …
  evaluate/
    experience.js             total/relevant months, gaps-as-info, seniority signals
    education.js              degree level vs requirement
  scoring/
    config/scoring.v1.json    weights + reasoning, versioned
    atsCompatibility.js       Score A
    jobMatch.js               Score B
    result.js                 { score, coverage, components[{ status, points, max, reason, evidence }] }
  explain/
    report.js                 facts / suggestions / uncertain sections
    recommendations.js        suggestions linked to the evidence that triggered them
  convert/
    layoutModel.js            ResumeProfile → template-neutral model (no new content)
    suggestions.js            optional rewrites, each with before/after + reason
    integrity.js              guard: every output token traceable to input (or approved)
    render/pdf.js             12 templates, Unicode fonts
    render/docx.js            Word output (handles Unicode natively)
  semantic/                   [optional, Stage 2] embeddings adapter, off by default
config/README.md              how to edit taxonomy/weights safely; review checklist
benchmark/
  data/{dev,validation,holdout}/   synthetic resumes + JDs + ground-truth annotations
  run.js                      computes metrics (§9); writes benchmark/reports/<date>.json
```

**Compatibility:**
- `lib/ats.js` and `lib/atsResume.js` stay and keep their current exports.
- Once the new engine is approved for release, they become thin adapters over it, so `app/scan/page.js` and the existing tests keep working throughout.

## 6. Technology choices (Proposal)

| Need | Recommendation | Why | Alternatives considered |
|---|---|---|---|
| Language | **JavaScript + JSDoc types**, checked with `tsc --checkJs` in CI | Matches the codebase. Type checking catches bugs without a rewrite. | Full TypeScript migration: bigger change, can come later |
| PDF reading | **pdf.js (pdfjs-dist), current major version, bundled via npm**, not cdnjs | Fixes the CVE-2024-4367 class of issue. A pinned, integrity-checked bundle. Gives positions and fonts for column/header detection. Also set `isEvalSupported: false`. | unpdf (wraps pdf.js anyway); server-side tools need the server |
| DOCX reading | **mammoth `convertToHtml`** (keeps lists and tables) **plus reading the Word header/footer XML directly with JSZip** | `extractRawText` drops bullets and tables. mammoth ignores headers by design. | Custom full DOCX parser: too much effort |
| Unicode PDF output | **pdf-lib + @pdf-lib/fontkit with embedded Noto Sans fonts** for Latin and accented text | jsPDF's built-in fonts can't draw non-Latin text | Upgraded jsPDF with custom fonts: possible, weaker font handling |
| **Indic script shaping** (Telugu/Hindi) | **Feasibility spike first.** Options: (a) harfbuzzjs (WASM) for shaping, with pdf-lib to place glyphs; (b) offer **DOCX output**, which Word shapes correctly; (c) both | No mainstream JS PDF library shapes complex scripts without help. Characters would display in the wrong order or form. | — |
| Skill taxonomy | **Our own JSON data files**, seeded by hand. Optional reference: ESCO (EU, open licence) or O*NET (US public domain), **after a licence check** | Configurable, testable, no API | Paid skills APIs: excluded by requirement |
| Text analysis | **Rules + our taxonomy** (Stage 1). No large NLP library. | Explainable, small, fast in the browser | compromise / wink-nlp: optional later for sentence parsing |
| Semantic matching (Stage 2, optional) | **transformers.js running in the browser** with a small sentence-embedding model (e.g. MiniLM class, ~25 MB quantised, downloaded only when the user turns it on) | Keeps resumes on the device. No paid API. | Hosted embeddings API: needs consent and money |
| OCR (optional) | **tesseract.js** with eng/tel/hin data, lazy-loaded, behind a button | Local, free | Cloud OCR: privacy and cost |
| LLM explanations (Stage 3, optional) | Off by default. Needs explicit per-use consent and an anonymised payload. Provider chosen later. | Requirement §6 | — |
| Tests | **Vitest** (in place) + **Playwright** for end-to-end | Already working; Playwright covers upload → result → pay → download | Cypress |
| Payment verification | **Razorpay Orders API + server-side signature check** in a Next.js route | The only secure option | — |

**Dependencies:** every new dependency gets a one-paragraph justification and a licence check before it is installed (§14).

## 7. Data flow (Proposal)

```
1. Upload ─► [browser] validate: extension, size, AND file signature (%PDF / PK zip)
2.        ─► Document engine (browser, local libs from our bundle, not CDN)
3.        ─► ResumeProfile with evidence + confidence
4.        ─► "Check what we read" panel: candidate can fix name, sections, dates  ◄── NEW
5. Optional JD paste ─► JobProfile (requirements shown, candidate can untick wrong ones)
6.        ─► Score A (always) + Score B (only with JD) + explanations
7. Pay ₹49 ─► server: create Razorpay order ─► checkout ─► server: verify signature
             ─► server returns short-lived signed download token        (no resume data sent)
8. Convert ─► layout model (no new content) + suggestions (candidate accepts/rejects each)
          ─► integrity check ─► PDF/DOCX render ─► download
```

**Privacy:**
- Steps 1–6 and 8 run in the browser, exactly as the privacy policy promises today.
- Step 7 sends only the order and payment ids to our server.
- No resume text is logged, stored or sent anywhere.
- An automated test (§9.4) checks that no network request carries resume content.

**Known limit (Decision needed, §14 Q1):** because step 8 runs in the browser, a technical user can still bypass payment. Verification in step 7 prevents fake payment records and stops casual tampering, but it can't make client-side generation tamper-proof. The only full fix is server-side generation, which **breaks the "never uploaded" promise** and requires updating the privacy policy.

## 8. Scoring methodology (Proposal)

### 8.1 Rules that apply to both scores

- **Status per component:** `matched` / `partially matched` / `not demonstrated` / `unclear` / `not applicable` / `insufficient evidence`.
- **Coverage-aware scoring:**
  - Score = points earned ÷ points *available from components we could evaluate* × 100.
  - Every report shows the **coverage %**.
  - If coverage is below 70%, the score is shown as **"provisional"**.
- **Weights live in `scoring.v1.json`,** each with a written reason. These weights are **our product's judgement, not an industry standard.** The UI and documentation will say so.
- **Version stamp:** the engine version and config version are printed on every report, so scores can always be explained later.
- **No clamping, no hiring labels.** Labels describe readiness ("ready", "needs fixes"), never likelihood of being hired.
- **Personal details are ignored.** Text in personal-details sections (date of birth, gender, marital status, religion, caste, photo, nationality) is **excluded from every score**. Tests prove this (§9.3).

### 8.2 Score A: ATS Compatibility (no job description needed)

Measures whether a typical ATS **can read** the resume. Starting weights are for discussion:

| Component | Starting weight | What earns points | Reasoning |
|---|---|---|---|
| Text readability | 20 | Selectable text, no garbled characters, sensible reading order (no column interleave) | If text can't be read, nothing else matters |
| Contact details | 10 | Email and phone found, each with evidence | Required for any application |
| Section structure | 20 | Recognised standard headings for experience/projects, education, skills | ATS parsers map content by headings |
| Parsing reliability | 20 | Confidence of the extracted experience/education entries (dates parsed, titles found) | Mirrors how much a real ATS would populate |
| Formatting risk | 15 | Few risk signals: tables, multi-column, text in page headers, images-as-text, icon fonts | Known causes of ATS misreads (shown as warnings with locations) |
| Content organisation | 15 | Bullet-point structure, reverse-chronological order, consistent date format | Readability for parser and recruiter |

**Moved out of the score:**
- Action verbs, metrics and length are **writing-quality suggestions**, not ATS compatibility. They go to the recommendations panel with no points attached.
- Keywords move to Score B.

This fixes L1, L3 and L10 by design.

### 8.3 Score B: Job Match (only when a job description is given)

| Component | Starting weight | How it is evaluated |
|---|---|---|
| Required skills | 40 | Per requirement: `matched` (demonstrated in experience/projects = full; listed only = 0.6, configurable), `partially matched` (related skill per taxonomy, e.g. MySQL for PostgreSQL = 0.3), `not demonstrated` = 0 |
| Preferred skills | 15 | Same as above |
| Relevant experience | 20 | Relevant months vs minimum years, if the JD states one. Not stated → `not applicable`. Dates unreadable → `insufficient evidence` |
| Role / responsibility alignment | 10 | Overlap of JD responsibility phrases with experience bullets (Stage 1: taxonomy + phrases; Stage 2: optional embeddings) |
| Education | 10 | Degree level/field vs requirement. Not required → `not applicable` |
| Certifications | 5 | Only if the JD asks for them |

**Example of a component explanation:**

> **Required: NestJS** — **Matched (demonstrated).**
> Resume evidence: "Developed REST APIs using NestJS for 12 services" (Experience → Acme Tech).

**Anti-stuffing:**
- A skill counts **once**, however often it appears.
- Skills listed without any supporting use are capped (the "listed only" factor).
- Text in white or tiny fonts (detectable in PDFs) is flagged and excluded.
- Long keyword dumps raise a warning.

**Wording rule:** "Not demonstrated in your resume" — **never** "you don't have this skill".

### 8.4 Calibration rules

- Weights are tuned **only** on the dev set and checked on the validation set.
- The holdout set is run **once** per release candidate and never used for tuning (§9).
- Any weight change bumps the config version and is recorded in a changelog with before/after benchmark numbers.

## 9. Testing and benchmarking strategy (Proposal)

### 9.1 Test layers

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Each extractor, the date parser, the skill matcher (positive + false-positive cases per ambiguous skill), the JD analyser, each score component |
| Integration | Vitest + generated PDF/DOCX | Document → profile → scores; PDF/DOCX/paste parity; layout variants; converter integrity |
| Regression | Vitest | Every bug fixed gets a test that failed before the fix. The existing 698 tests remain; the 56 known-bug tests flip from failing to passing as fixes land. |
| End-to-end | Playwright | Upload, scan, JD paste, correct-a-field, pay (Razorpay test mode), template choice, download; admin login/ads |
| Security | Vitest + route tests | Payment verification (bad signature, replayed order, amount mismatch), admin auth and rate limit, file signature checks, "no resume data in network requests" |

### 9.2 Benchmark dataset

**Composition:**
- **Size target (estimate):** 90 synthetic resumes and 30 synthetic JDs to start, growing over time.
- **Coverage:** every category in your brief (fresher, experienced, technical, non-technical, career change, gaps, multi-column, multi-page, all formats, Unicode, missing information, irrelevant keywords, stuffing, seniority levels).
- **Splits:** **dev 60% / validation 20% / holdout 20%**, assigned once by a fixed random seed, stratified by category. Holdout files live in a separate folder that tuning scripts refuse to read.

**Ground truth:**
- Annotations are JSON per resume: every field with its exact source text, and per resume–JD pair the expected status of each requirement.
- **Manual review is required.** I can draft the annotations, but each one must be checked and signed off by a person, and the benchmark report records who reviewed it. Until then the metrics are labelled "machine-drafted ground truth".

**Real-world check (Phase 9):**
- A small set of real exported resumes from Word, Canva and Google Docs.
- Sources: volunteers who give written consent, or resumes recreated by hand. Never scraped.
- Personal data is replaced before the files enter the repository.

### 9.3 Metrics (reported as measured, with dataset size and date)

| Metric | Definition |
|---|---|
| Field extraction precision / recall / F1 | Per field type (name, email, title, company, dates, degree…), exact and normalised match |
| Skill match precision / recall | Against annotated skill mentions |
| False positive / false negative rate | Per ambiguous skill and overall |
| Requirement status accuracy | JD requirement status vs annotation |
| Scoring consistency | Same input 10× → identical; paraphrase-only changes → within ±3 points (threshold to be agreed) |
| PDF / DOCX / paste parity | Score difference per resume across formats |
| Content preservation | % of facts in output, number changes (must be 0), added content without approval (must be 0) |
| **Fairness invariance** | Changing name, gender words, date of birth, marital status, religion or photo presence → **score must not change** |

**Reporting rules:**
- I won't publish any accuracy claim, on the website or elsewhere, until holdout results exist.
- Any claim will then quote the measured number, the dataset size and its limitations.

### 9.4 Privacy test

A Playwright test records every network request during a full scan and conversion. It fails if any request body or URL contains text from the test resume.

## 10. Security and privacy considerations

| Topic | Current (Fact) | Proposal |
|---|---|---|
| Resume handling | Browser-only; matches the privacy policy | Keep. Add the §9.4 test. Never log resume text (also in error messages and analytics). |
| File validation | Extension + 10 MB, client-side | Add a file-signature check, page limit (e.g. 10 pages) and extraction timeout. Reject encrypted PDFs with a clear message. |
| Third-party scripts | pdf.js, mammoth, jsPDF from cdnjs, no integrity check | Bundle from npm (pinned, audited). Only Razorpay's checkout.js stays external, as Razorpay requires. |
| Vulnerable versions | next 14.2.3 (critical), pdf.js 3.11, jsPDF 2.5.1 | Upgrade in Phase 1/8 with the full test suite as a safety net |
| Payment | Not verified; "paid" flag forgeable | Razorpay Orders + signature verification on the server; amount fixed on the server; idempotent; key secret only in server env |
| Admin | HMAC cookie, 1-second delay on failure | Add per-IP attempt limiting with lockout; keep sameSite=strict; audit log of admin changes (no secrets) |
| HTTP headers | None | Content-Security-Policy (allow Razorpay), X-Content-Type-Options, Referrer-Policy, frame-ancestors |
| Secrets | `.env.local` holds ADMIN_PASSWORD; `.env*` git-ignored | Keep. Add a pre-commit secret scan once git exists. Remove the copied `.gitconfig` identity from the project folder (with your approval). |
| Optional AI features | None | Off by default. Explicit per-use consent. No resume leaves the device without it. |
| Fairness | Personal-details section ignored for scoring only by accident | Explicit exclusion + invariance tests (§9.3). No photo analysis, ever. |

## 11. Migration strategy

This replaces the old engine step by step. There is no big-bang rewrite.

1. **Build alongside.** `lib/engine/` is built next to the old code. The old `lib/ats.js` and `lib/atsResume.js` remain the live code.
2. **Shadow comparison.** A test script runs both engines on the benchmark and records the differences. Every difference must be explained by a known fix.
3. **Feature flag.** `NEXT_PUBLIC_ENGINE=v2` (default `v1`) and a `?engine=v2` preview parameter in development only. The scan page renders the new two-score result only when the flag is on.
4. **Adapters.** When v2 is approved, `analyzeResume` and `buildAtsResume` call the new engine internally and keep their old return shape, so nothing that imports them breaks. The 12 templates move to the new renderer **with a visual comparison test** (page render snapshot per template).
5. **Switch.** Release with a short "Our scoring changed" note. Scores **will** move: inflated scores (B1, B2, B6) go down and penalised DOCX resumes go up.
6. **Remove old code.** Only after a release cycle with no rollback, and only with your approval.

**Rollback:** flip the flag back. Both engines stay deployable until step 6.

## 12. Phase-by-phase implementation plan

Each phase follows the same steps: inspect, propose, approve, write tests first, implement, run the full suite, report, approve.

| Phase | Scope | Main files | Exit criteria |
|---|---|---|---|
| **0** | This document | `OWN_ATS_ARCHITECTURE_PLAN.md` | Your approval + answers to §14 |
| **1** | `git init` with **your** identity; initial commit of current state; `.gitignore` check; pre-commit secret scan; CI script (`npm test`); dependency upgrade plan (Next.js patched 14.x first) | repo root, `package.json` | Clean history, tests run in CI, `npm audit --omit=dev` free of critical issues |
| **2** | Document engine + resume extraction with evidence/confidence; date parser; "check what we read" data model | `lib/engine/document/*`, `extract/*` | L6–L10, L14 tests pass; field F1 measured on dev/validation |
| **3** | Skill taxonomy (seed of about 400 skills, Indian job market focus) + matcher; JD analyser | `skills/*`, `jd/*` | B2 false-positive tests pass; skill precision/recall measured |
| **4** | Score A (ATS Compatibility) with coverage | `scoring/atsCompatibility.js`, config | L1, L3 fixed; consistency + parity + fairness tests pass |
| **5** | Score B (Job Match) + experience/education evaluation; JD input UI behind the flag | `scoring/jobMatch.js`, `evaluate/*`, scan page (flagged) | Requirement status accuracy measured; anti-stuffing tests pass |
| **6** | Explanations, recommendations, field-correction UI | `explain/*`, scan page (flagged) | Every component has a reason + evidence (test-enforced) |
| **7** | Converter integrity, suggestions with approval, Unicode PDF (+ DOCX output), 12 templates ported | `convert/*`, `TemplatePicker` | B3, B5, B6, C1, F tests pass; preservation = 100% facts, 0 unapproved additions; template snapshots match |
| **8** | Payment verification, admin rate limiting, security headers, file validation, privacy test, performance (large PDFs) | `app/api/payment/*`, `next.config.js`, admin routes | Security tests pass; Lighthouse/perf budget agreed |
| **9** | Benchmark run on holdout; real-world consented set; optional OCR/embeddings spikes | `benchmark/*` | Metrics report with limitations |
| **10** | Production review: flag switch, docs, monitoring without resume data, rollback drill | — | Your go/no-go |

## 13. Risks and estimated complexity

Complexity uses **S** (≤ 2 days), **M** (3–5 days), **L** (1–2 weeks) and **XL** (> 2 weeks) for one developer. These are **estimates**, not commitments.

| Phase / item | Complexity | Main risks | Mitigation |
|---|---|---|---|
| 1 Git, CI, upgrades | M | The Next.js upgrade may change behaviour | Patch-level upgrade first; full suite + manual smoke test |
| 2 Document + extraction | **L** | Real PDFs (Canva, Word) are much messier than test fixtures; column detection has edge cases | Real-world set early (Phase 2, not 9); confidence + warnings instead of silent guesses |
| 3 Taxonomy + JD analysis | **L** | Taxonomy quality is ongoing work; JD wording varies widely | Data-driven, reviewed files; start with the 20 existing role families |
| 4 Score A | M | Users notice score changes | Feature flag, release note, explanations |
| 5 Score B | **L** | "Relevant experience" is subjective | Show evidence; mark unclear cases "unclear", not penalised |
| 6 Explanations + correction UI | M | UI complexity on mobile | Progressive disclosure; Playwright tests |
| 7 Converter + Unicode | **L–XL** | **Indic shaping in PDF is the single largest technical risk** | Spike first (2 days); DOCX output as a guaranteed fallback |
| 8 Security/payment | M | Razorpay order flow needs server routes and secret keys on Vercel | Test-mode keys; you add the live secret yourself |
| 9 Benchmark | M (ongoing) | Manual annotation time; real-resume consent | Start annotation in Phase 2; small but honest datasets |
| Cross-cutting | — | Scope creep; browser bundle size (pdf.js + fonts + optional models) | Lazy loading; size budget per page; optional modules off by default |

**Total (estimate):** roughly 8–12 developer-weeks for Phases 1–8. Phase 9 is ongoing.

## 14. Decisions needed before Phase 1

| # | Question | My recommendation |
|---|---|---|
| Q1 | **Payment vs privacy:** keep resume processing 100% in the browser (accepting that technical users can bypass payment), or generate the paid resume on the server (needs a privacy-policy change and resume upload)? | Keep browser-only + server-side payment verification. ₹49 makes bypass a low-value attack, and "never uploaded" is a strong selling point. |
| Q2 | Should the scan page get an optional **job description** box? Score B needs it. | Yes, optional, with the old "job role" line kept as a fallback hint |
| Q3 | Offer **DOCX download** alongside PDF? | Yes. It guarantees Telugu/Hindi correctness while the PDF Unicode spike runs. |
| Q4 | May I set up **git** in Phase 1 with your name/email (not the copied `emergent-agent` identity), and later remove the copied `.gitconfig` from the project folder? | Yes |
| Q5 | Approve adding dependencies as each phase needs them: **pdf-lib, @pdf-lib/fontkit, JSZip, Playwright**, Noto fonts; later optional **tesseract.js, transformers.js**? | Yes, one at a time with justification |
| Q6 | Who will **manually review** benchmark annotations? | You or a team member; I draft, a person approves |
| Q7 | Taxonomy scope for the first release: which job families matter most to your users? | Start with the 20 existing families, IT-heavy, Indian market |

---

**Next step:** once you approve the plan (with any changes) and answer Q1–Q7, I'll start **Phase 1** only, and report back before Phase 2. I haven't changed any application code in this phase.
