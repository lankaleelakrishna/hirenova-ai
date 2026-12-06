# HireNova AI — Bug Fix and Production Hardening: Completion Report

**Date:** 2026-12-05
**Scope:** Phases A–I of the hardening brief
**Final commit:** `894a0e4` · **Rollback tag:** `baseline-before-hardening` (`e72a1a1`)

> **Status in one line.** The bugs confirmed in Phase 2 are fixed. Every test passes except 11 skips and 1 to-do, which were already there at baseline. The production build passes on Next.js 16.5.0, and `npm audit --omit=dev` reports **0 vulnerabilities**.
>
> **This is not a production-ready declaration.** Payments will not work until `RAZORPAY_KEY_SECRET` is set in Vercel (§15). Several limitations remain (§12). Real-world PDFs from real candidates have not been tested.

---

## 1. Initial baseline

| Item | State before this work |
|---|---|
| Version control | Not a Git repository |
| Tests (Phase 2 suite, re-run before any change) | 698 total: **630 passed, 56 failed**, 11 skipped, 1 to-do |
| Framework | Next.js 14.2.3, React 18 |
| Production dependency audit | **1 critical, 5 high** (next, postcss, zod) |
| Payment | Razorpay checkout in the browser only. The "paid" flag lived in session storage and could be faked. |
| Admin login | 1-second delay after a wrong password. No attempt limit. |
| Uploads | Resume: extension and size only. Ad image: browser-reported MIME type. |
| Security headers | None |

The 56 failures broke down as:

| Count | Failure group |
|---|---|
| 15 | Reproductions of the seven Phase 1 bugs (B1–B7) |
| 3 | Summary with no heading |
| 6 | DOCX scoring differences |
| 14 | Layout risks A–F |
| 12 | Unicode output, one per template |
| 6 | Content-preservation findings |

See `PHASE_2_TEST_REPORT.md` §12.

## 2. Git baseline commit

The project had no Git history, so nothing existing was overwritten. Git was initialised with `core.autocrlf false`. The untouched project was committed and tagged before any code change.

| Commit | Content |
|---|---|
| `e72a1a1` (tag `baseline-before-hardening`) | Project exactly as found, plus the Phase 2 tests |
| `df9c7f8` | Converter integrity: no invented summary, title or skills; rewrites become opt-in suggestions |
| `5f9610b` | Unicode output, Word (DOCX) download, layout-aware extraction |
| `a2565e6` | ATS scoring: context-aware skills, real achievements, headings, fairness, explanations |
| `c17670a` | Job Match score, server-verified payments, admin lockout, upload checks |
| `a3d5051` | Await `cookies()` and route `params` (works on Next 14 and 15+) |
| `894a0e4` | Upgrade Next.js 14.2.3 → 16.5.0; override zod ≥ 4.6.6 |

**Excluded from Git:**
- `.env*` files. `!.env.example` was added so that the template, which holds no values, is tracked.
- `/.local-ads/`, `/tests/fixtures/generated/` and `/tests/reports/`.
- No secret values were printed or committed.

## 3. Files modified

47 files changed since the baseline: about 9,300 lines added and 1,760 removed, most of it the lockfile.

**New: application code**

| File | Purpose |
|---|---|
| `lib/skills.js` | Skill taxonomy (about 120 skills) with aliases, and context-aware matching |
| `lib/jobMatch.js` | Job-description analysis and the separate Job Match score |
| `lib/atsDocx.js` | Word (.docx) output in all 12 template styles |
| `lib/pdfFonts.js` | Script detection and Noto font loading for non-Latin PDF text |
| `lib/fileSignature.js` | Image signature sniffing |
| `lib/server/payments.js` | Razorpay order creation, signature and payment verification, entitlement tokens |
| `lib/server/rateLimit.js` | In-memory sliding-window rate limiter |

**New: routes**
- `app/api/payment/order/route.js`
- `app/api/payment/verify/route.js`
- `app/api/payment/recover/route.js`
- `app/api/payment/entitlement/route.js`

**New: fonts**
- `public/fonts/`: Noto Sans, Noto Sans Telugu and Noto Sans Devanagari, Regular and Bold, plus `OFL.txt` (SIL Open Font License).

**Modified: application code**

| File | Change |
|---|---|
| `lib/atsResume.js` | Converter |
| `lib/ats.js` | Parsing and scoring |
| `lib/extractText.js` | PDF and DOCX extraction |
| `lib/payment.js` | Client payment flow |
| `lib/config.js` | Comments only |
| `lib/server/adminAuth.js` | Async `cookies()` |
| `lib/server/adStore.js` | Image signature check |
| `app/scan/page.js` | Job-description input, Job Match card, suggestions panel, Word download, verified entitlement |
| `app/api/admin/*` | Async session calls; lockout on the login route |
| `app/api/ads/image/[name]/route.js` | Async `params` |
| `next.config.js` | Security headers |
| `.env.example` | New variable names, no values |
| `package.json`, `package-lock.json` | Dependency upgrades |

**New: tests**
- `tests/unit/converter-integrity.test.js`
- `tests/unit/extraction.test.js`
- `tests/unit/scoring-quality.test.js`
- `tests/unit/job-match.test.js`
- `tests/unit/security.test.js`
- `tests/integration/docx-output.test.js`
- `tests/setup/server-only.js`

**Modified: tests** (each change explained in §7)
- `tests/integration/layouts.test.js`
- `tests/unit/parsing.test.js`
- `tests/fixtures/resumes.js`
- `tests/setup/env.js`
- `vitest.config.mjs`

## 4. Bugs fixed

| ID | Bug (from Phase 2) | Status |
|---|---|---|
| B1 | Years, percentages and CGPA counted as measurable achievements | Fixed |
| B2 | Short skill names (Go, R, C, Excel) matched ordinary words | Fixed |
| B3 / C3 | Non-Latin text (Telugu, Hindi, `Ś`, `₹`) deleted from the converted PDF | Fixed: text is kept. See §12 for a shaping limitation. |
| B4 | Common headings not recognised ("Experience & Projects", "Skills Summary", "Academic Details", …) | Fixed |
| B5 / C2 | Converter invented a summary | Fixed |
| B6 | Invented summary raised the score | Fixed (follows from B5) |
| B7 | Critical and high vulnerabilities in production dependencies | Fixed: 0 production vulnerabilities |
| C1 | Converter added skills the candidate never listed (for example "Oracle" taken from a certification) | Fixed |
| C4 / F | Weak-phrase rewrites applied silently; two were wrong ("Supported new joiners learn", "Worked on" → "Contributed to") | Fixed: rewrites are now opt-in suggestions, and the two wrong rules were removed |
| — | Title taken from the user's chosen target role instead of the resume | Fixed |
| P1 | Summary paragraph without a heading was not recognised | Fixed: inferred, with partial credit and a recommendation |
| A | Two-column PDFs interleaved line by line | Fixed: column detection, with a guard against mistaking tables for columns |
| B | Running headers and footers ("Page 1 of 2", "Resume – Confidential") leaked into sections | Fixed |
| C | Name and contacts in a DOCX page header were lost | Fixed |
| D | DOCX tables split into one cell per line | Fixed: a row becomes one line, cells separated by `|` |
| E | DOCX and PDF of the same resume scored differently | Fixed |
| Security | Payment could be faked in the browser | Fixed: the server creates the order, verifies it and issues a signed entitlement |
| Security | No admin login attempt limit | Fixed: 5 failures per IP and 50 per instance within 15 minutes, then HTTP 429 |
| Security | Ad image type trusted from the browser | Fixed: type taken from the file's signature bytes; HTML and SVG rejected |
| Security | Resume upload checked by extension only | Fixed: `%PDF-` and ZIP signatures checked; empty, oversized and over-20-page files refused with clear messages |
| Security | No security headers | Partly fixed: `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`; `X-Powered-By` removed. No CSP yet (§15). |
| Feature (F) | No job-description matching | Added: a separate Job Match score next to the ATS Compatibility score |

## 5. Root causes

- **B1:** Any number in the resume counted as a "result", including years, percentages and grades in the Education section.
- **B2:** Skills were matched as plain substrings or whole words, with no idea of context. "Go" in "go to meetings" counted as the Go language.
- **B3:** `cleanText` stripped every character outside Latin-1, because the built-in PDF font (Helvetica) cannot draw anything else. The data loss was a workaround for a font limit.
- **B4, P1:** The heading list was exact-match and small. It missed "and" versus "&", plurals and longer headings. A paragraph without a heading was never treated as a summary.
- **B5, B6, C1, title bug:** The converter was designed to fill gaps. It generated a summary from the target role, added skills found anywhere in the text from a fixed pool, and used the target role as the title.
- **C4 / F:** Rewrite rules were applied automatically and were plain word swaps. They broke grammar ("Helped X learn" → "Supported X learn") and changed claims.
- **B7:** Next.js 14.2.3 is affected by several published advisories. postcss arrives through Next itself. zod arrives through `@vercel/blob` → `@vercel/oidc`.
- **Layout A–E:**
  - PDF text was joined by y-position only, with no column or page-margin logic.
  - DOCX was read with `extractRawText`, which drops headers and footers and flattens tables.
- **Payment:** No server-side component existed, so nothing could check a payment.

## 6. Implementation details

**Converter integrity (B5, B6, C1, C4)**
- `buildAtsResume` only rearranges and normalises what the candidate wrote.
- A summary is included only if the resume has one; the title only if the resume states one.
- Skills come only from the skills section.
- Rewrites are returned as `suggestions[]`, each with an id, before, after and reason. They are applied only when the user ticks them in the new panel on `/scan`.
- Before any download, `findAddedContent(rawText, resume)` checks that every line of output can be traced to the input. If not, the download is refused, so a future regression cannot silently add content.

**Unicode output (B3)**
- `cleanText` now keeps all text (NFC-normalised, control characters removed).
- The PDF renderer splits each line into script runs:
  - Latin-1 text keeps the built-in font, so English resumes look exactly as before.
  - Other scripts use embedded Noto fonts, loaded only when needed.
- A Word (.docx) download was added for every template. Word shapes Indic text correctly (see §12).

**Extraction (A–E)**
- PDF:
  - column-gutter detection, with a table guard and a guard against several conflicting gutters
  - running header and footer removal
  - no stray space before closing punctuation
  - `isEvalSupported: false` (a pdf.js hardening setting)
  - clear errors for password-protected and damaged files
- DOCX:
  - read through `convertToHtml`; list items become bullets and table rows become one line each
  - header and footer text read from the .docx archive with the browser's own `DecompressionStream` (no new library)

**Scoring (B1, B2, B4)**
- `SCORING_VERSION = 2.0.0` keeps the same 7 components.
- Each component now carries an explanation, evidence and a confidence level. The UI calls the score "ATS Compatibility Score" and states that it is an estimate.
- **Results:** counted only in experience, projects, achievements and summary. A line must show a real result, such as a unit, count, money, percentage change, rank or time saved. Dates, phone numbers, grades and "X years of experience" are excluded.
- **Keywords:** scored by recognised skills and **no longer depend on the selected target role**, so choosing a different role can't change the score. Role keywords appear only as suggestions.
- **Fairness:** personal details (date of birth, gender, marital status, nationality, religion, photo) are excluded from scoring. Career gaps are not penalised in the ATS score.

**Skills (B2)**
- `lib/skills.js` holds canonical names, aliases and categories.
- **Ambiguous names** (Go, R, C, Excel, Rust, Swift, Spring, …) count only when they appear:
  - in a list
  - with a qualifier ("Go language", "R programming")
  - capitalised after a preposition in prose ("built in Go")
- Each match reports how it was found and the evidence text.

**Job Match (F)**
- Separate from the ATS score, and shown only when a job description of at least 50 characters is pasted.
- **Job description analysis:** required and preferred skills, years of experience, education level, certifications and responsibilities.
- **Weights:**

  | Component | Weight |
  |---|---|
  | Required skills | 40 |
  | Preferred skills | 15 |
  | Experience | 20 |
  | Responsibilities | 10 |
  | Education | 10 |
  | Certifications | 5 |

- **Skill credit:**

  | Evidence in the resume | Credit |
  |---|---|
  | Skill shown in experience or projects | 1.0 |
  | Skill only listed | 0.6 |
  | A related skill | 0.3 |

- Components the job description doesn't mention are left out rather than scored as zero.
- The result reports how much of the job description could be evaluated. It is marked **provisional** when that coverage is low.
- Experience is computed from merged date ranges. Gaps are reported as information and never penalised.

**Payments**

1. `POST /api/payment/order`: the server creates the Razorpay order. The **amount is fixed on the server** (₹49), whatever the client sends.
2. Checkout opens with that `order_id`.
3. `POST /api/payment/verify` checks the HMAC-SHA256 signature with `RAZORPAY_KEY_SECRET`, using a constant-time comparison. It then returns a signed entitlement token valid for 24 hours.
4. `/scan` re-checks the token through `/api/payment/entitlement` after a reload.
5. `/api/payment/recover` re-validates an older payment by its ID with Razorpay. It accepts only a captured or authorised ₹49 INR payment.

If the secret is not set, all payment routes return 503, so there is no silent fallback to unverified payments.

**Rate limits:**

| Route | Limit |
|---|---|
| order | 20 per 10 minutes per IP |
| verify | 30 per 10 minutes per IP |
| recover | 10 per 10 minutes per IP |
| admin login | 5 failures per IP / 50 per instance within 15 minutes; while locked, even the correct password is refused |

**Next.js 16 compatibility:** `cookies()` and route `params` are awaited. This is required in Next 15+ and harmless in 14.

## 7. Tests added

| File | Tests | Covers |
|---|---|---|
| `tests/unit/converter-integrity.test.js` | 45 | No invented summary, title or skills on all 12 fixtures; suggestions opt-in; integrity check; Unicode preserved through the converter and PDF |
| `tests/unit/extraction.test.js` | 17 | Columns, tables versus columns, running headers, DOCX header/footer/tables, file signature validation, damaged and encrypted files |
| `tests/unit/scoring-quality.test.js` | 94 | Result detection, skill context, headings, inferred summary, independence from the target role, personal-data exclusion, explanations |
| `tests/unit/job-match.test.js` | 23 | Job-description parsing, demonstrated versus listed skills, experience timeline, gaps not penalised, coverage and provisional flag |
| `tests/unit/security.test.js` | 13 | Signature verification, token forgery and expiry, server-fixed amount, 503 without secret, recovery rules, rate limits, admin lockout, image sniffing |
| `tests/integration/docx-output.test.js` | 146 | 12 templates × 12 resumes as .docx, read back: nothing missing, order kept, Unicode kept |

The new tests total **338**. Razorpay is never contacted: `fetch` is stubbed in the tests.

**Changes to pre-existing tests (disclosed in full; no assertion was weakened, no test skipped):**
- **`layouts.test.js` §F:** the rewrite tests now check the suggestion model. The output must keep the exact wording unless a suggestion is accepted, an accepted suggestion must be applied, and the grammar and number checks now apply to both the output and the suggestion. These checks are stricter than before.
- **`layouts.test.js`, unusual headings:** the skill is checked in the skills section. It also appears in the objective paragraph, which is now correctly detected as the summary.
- **`parsing.test.js`:** the expected section order includes a summary when the resume has an objective without a heading. This is the fix for finding P1.
- **`fixtures/resumes.js`:** one fixture heading changed from "Internships & Training" to "Certifications & Trainings". The B4 fix correctly maps "Internships & Training" to experience, so the old fixture no longer tested what it meant to test.
- **`known-bugs.test.js`, `preservation.test.js`, `templates.test.js`, `formats.test.js`, `scoring.test.js`:** **unchanged**. Their former failures pass because the code was fixed.

## 8. Before and after test results

All numbers are from actual runs. The "after" run used a clean `npm ci` at commit `894a0e4` with Next.js 16.5.0.

| Suite | Before: passed / failed | After: passed / failed |
|---|---|---|
| smoke | 2 / 0 | 2 / 0 |
| parsing | 409 / 3 (11 skipped, 1 to-do) | 412 / 0 (11 skipped, 1 to-do) |
| scoring | 25 / 0 | 25 / 0 |
| known bugs B1–B7 | 5 / 15 | 20 / 0 |
| formats | 5 / 6 | 11 / 0 |
| layouts A–F | 10 / 14 | 26 / 0 (2 tests added for the suggestion model) |
| templates | 132 / 12 | 144 / 0 |
| preservation | 42 / 6 | 48 / 0 |
| *new suites (§7)* | — | 338 / 0 |
| **Total** | **630 / 56** of 698 | **1026 / 0** of 1038 |

**Skipped and to-do (unchanged):**
- The 11 skipped tests are Indic-script round trips through PDF text extraction. pdf.js can't reliably read back shaped Indic glyphs, so these can't be asserted.
- The 1 to-do is unchanged.

**How the main checkout differs:** in the main checkout, which still has Next 14 in `node_modules` until `npm ci` is run, the same suite gives 1025 passed and 1 failed. The failure is B7, which audits the installed packages. It passes once the upgraded packages are installed.

**ATS score changes on the 12 fixtures** (old → new):

| Resume | Old | New |
|---|---|---|
| fresher | 82 | 80 |
| experienced | 82 | 92 |
| customer-support | 70 | 73 |
| data-analyst | 83 | 79 |
| java | 80 | 77 |
| backend | 72 | 77 |
| project-manager | 86 | 88 |
| no-summary | 58 | 51 |
| no-experience | 77 | 74 |
| multi-education | 69 | 64 |
| duplicate-skills | 64 | 67 |
| indic | 63 | 64 |

The changes come from the corrected results rule and from role-independent keywords. Scores are now repeatable regardless of which target role is selected.

## 9. Security improvements

- **Payment:**
  - server-created orders with a server-fixed amount
  - HMAC signature verification
  - signed, expiring entitlements
  - payment recovery checked against Razorpay
  - 503 when not configured
- **Admin:** per-IP and per-instance lockout; the session cookie stays httpOnly, `secure` in production and `sameSite=strict`.
- **Uploads:** resume signature, size and page checks; ad image types taken from the file bytes, rejecting HTML and SVG disguised as images.
- **pdf.js:** `isEvalSupported: false`, which mitigates the pdf.js ≤ 4.1.392 advisory; the library stays on version 3.11.174 (see §12).
- **Headers:** `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` and `Permissions-Policy`. `X-Powered-By` removed. `Cache-Control: no-store` on `/admin`, `/api/admin/*` and `/api/payment/*`.
- **Dependencies:** production audit went from 1 critical and 5 high to **0**.
- **Privacy:** no candidate data is sent to any external service. Resumes are still processed only in the browser. The payment routes receive only Razorpay IDs and signatures.

## 10. Dependency upgrades

| Package | Before | After | Reason |
|---|---|---|---|
| next | 14.2.3 | **16.5.0** | Critical and high advisories; Next 16.3+ is needed for all fixes |
| eslint-config-next | 14.x | 16.5.0 | Matches next |
| postcss (inside next) | vulnerable | patched | Comes with next |
| zod (via @vercel/blob → @vercel/oidc) | < 4.6.6 | ≥ 4.6.6 through an npm `overrides` entry | GHSA-mrhx-c7xc-m3w5 |
| jspdf | 2.5.1 from cdnjs | **4.2.1 from npm**, imported dynamically | Advisories in 2.5.1; now bundled and version-locked |
| docx | — | 9.16.2 (new) | Word download |
| react, react-dom | 18 | 18 (unchanged) | Next 16 supports React 18 but marks it deprecated; React 19 is a separate step (§15) |

**Remaining `npm audit` findings (dev-only):**
- **tar** (critical): via `canvas` → node-pre-gyp, test tooling only.
- **pdfjs-dist** (high): the npm copy is used only by tests. The browser loads the same version from the CDN (see §12).
- **mammoth** (moderate): a Node file-access advisory; the site runs it in the browser.
- **glob** (moderate).

None of these are installed in production.

## 11. Build results

`next build` on the final commit, after a clean `npm ci`, run in a separate Git worktree so the running dev server was not disturbed:

```
▲ Next.js 16.5.0 (Turbopack)
⚠ React 18 support is deprecated in Next.js 16 and will be removed in Next.js 17.
✓ Compiled successfully
✓ Generating static pages (11/11)
exit code 0
```

- **Static pages:** `/`, `/scan`, `/admin`, `/contact`, `/privacy`, `/refund-policy`, `/terms`, `/robots.txt`, `/sitemap.xml`
- **Server routes:** `/api/ads`, `/api/ads/image/[name]`, `/api/admin/{ads,login,session,upload}`, `/api/payment/{order,verify,recover,entitlement}`

**Smoke test** of `next start` on port 3100, with a throwaway admin password set only for that process:

| Check | Result |
|---|---|
| `/`, `/scan`, `/admin`, `/privacy`, `/api/ads`, `/robots.txt`, `/sitemap.xml`, `/fonts/NotoSans-Regular.ttf` | 200 |
| Missing ad image | 404 |
| Security headers | Present; no `X-Powered-By` |
| Wrong admin password | 401 |
| Correct password | Session cookie set (`Secure; HttpOnly; SameSite=strict`); `/api/admin/session` → `admin: true`; `/api/admin/ads` → 200 with the cookie, 401 without |
| Logout | Cookie cleared |
| Entitlement with a fake token | `{"valid": false}` |
| Payment order without the secret | 503 (expected locally) |

A successful build is **not** proof of production readiness. See §12 and §15.

## 12. Remaining limitations

1. **Indic scripts in the PDF:**
   - Telugu and Devanagari text is now complete in the PDF.
   - jsPDF does not shape complex scripts, so some conjuncts and vowel signs can look imperfect.
   - The app shows a notice and recommends the Word download, which renders correctly in Word.
   - Fixing this inside the PDF needs a shaping engine, such as HarfBuzz compiled to WebAssembly, of roughly 400 KB.
2. **Payments can still be bypassed by a technical user.** The PDF is generated in the browser. The server verifies payment correctly, but someone editing the page's JavaScript could produce the file without paying. Closing this fully means generating the file on the server, which is an architecture change.
3. **Rate limits are per server instance and in memory.** On Vercel, several instances each keep their own counters, and counters reset on cold start. A shared store, such as Vercel KV or Upstash, would make them global.
4. **pdf.js 3.11.174 and mammoth 1.6.0 still load from cdnjs.** pdf.js is mitigated with `isEvalSupported: false`. Moving to pdf.js 4.2+ (ES-module only) is a separate change.
5. **Not yet verified:**
   - DOCX output is tested by reading it back programmatically. It has **not** been opened and checked by eye in Microsoft Word, LibreOffice or Google Docs.
   - There are no browser end-to-end tests (Playwright): the full upload → score → pay → download flow in a real browser was not automated.
   - All test resumes are synthetic. Real candidate PDFs from Canva, Word, LaTeX and scans have not been tested. Scanned and image-only PDFs have no OCR and will extract little or no text.
6. **No Content-Security-Policy yet** (§15).
7. **Scores are estimates.** Real ATS products differ from each other. The app now says so, and no accuracy claim should be made.
8. **Main checkout `node_modules`** still holds Next 14 until `npm ci` is run (§13).

## 13. Deployment checklist

1. **Stop the local dev server**, run `npm ci`, then `npm run dev`. Confirm `/scan` works locally on Next 16.
2. In **Vercel → Project → Settings → Environment Variables**, for Production (and Preview if used):
   - `RAZORPAY_KEY_SECRET`: the Razorpay Key Secret that pairs with the existing `NEXT_PUBLIC_RAZORPAY_KEY_ID`. **Required**: without it, checkout returns 503.
   - `PAYMENT_TOKEN_SECRET` (optional, recommended): a long random string. Changing it later makes existing 24-hour entitlements invalid.
   - Check that `ADMIN_PASSWORD` and `BLOB_READ_WRITE_TOKEN` are still set.
3. Check that the Vercel project's Node.js version is 20 or later, as Next 16 requires.
4. Deploy to a **Preview** first, then on the preview:
   - Make one real ₹49 test payment, or use Razorpay test keys on Preview.
   - Confirm the download works and the payment shows as captured in the Razorpay dashboard.
   - Reload `/scan` to confirm the entitlement survives.
   - Log in to `/admin`; try one wrong password to confirm the 401.
   - Upload a real PDF and a real DOCX; check the ATS score and Job Match.
   - Download PDF and Word for at least two templates, and open the Word file in Word.
5. Promote to Production and repeat the payment check once.
6. Watch the Vercel function logs for `/api/payment/*` errors for the first day.

## 14. Rollback instructions

- **Whole project back to the state before this work:**
  ```
  git checkout baseline-before-hardening   # inspect
  git switch -c rollback baseline-before-hardening
  npm ci
  ```
  On Vercel, use **Deployments → (previous deployment) → Promote to Production**. This is instant and needs no Git change.
- **Only the Next.js upgrade:** `git revert 894a0e4`, then `npm ci`. The code in `a3d5051` works on both Next 14 and 16.
- **Payment flow only:** revert `c17670a`. This also removes Job Match and the admin lockout from the same commit, so prefer a Vercel rollback if only payments are at fault.
- **No database or data migrations were made,** so rollback loses no data. Entitlement tokens issued by the new version are simply ignored by the old one.

## 15. Items requiring human approval

| # | Item | Why it needs you |
|---|---|---|
| 1 | Set `RAZORPAY_KEY_SECRET` (and optionally `PAYMENT_TOKEN_SECRET`) in Vercel | Production environment variables and payment provider settings; I did not change them. **Payments stop working on deploy until this is done.** |
| 2 | Marketing and legal claims | These were **not changed** because they are business decisions, but they conflict with "never claim guaranteed outcomes": <br>• `app/page.js` headline "ATS-Optimized Resume That Gets You Interview Calls" <br>• testimonials claiming interview results <br>• "Interview Calls or 100% Money Back Guarantee" in the page, footer and refund policy <br>• the Terms page mentions LLM/AI processing that the product does not use |
| 3 | Content-Security-Policy | Must allow Razorpay, cdnjs, Vercel Blob and Google verification. Recommend shipping it in report-only mode first and reviewing violations. |
| 4 | Next.js 16 upgrade going to production | A major-version change. It was tested here (§8, §11) but should be checked on a Vercel Preview first. React 19 is a later, separate decision. |
| 5 | Server-side PDF generation | The only full fix for limitation 12.2. This is an architectural change. |
| 6 | Shared rate-limit store (Vercel KV, Upstash) | A new paid or free-tier service. |
| 7 | HarfBuzz shaping for Indic PDFs | Adds about 400 KB to the page for Indic users. |
| 8 | pdf.js 4.x and mammoth 1.13 in the browser | Changes the parsing engine; needs a re-run of the full suite plus real-PDF testing. |
| 9 | Answers to Q1–Q7 in `OWN_ATS_ARCHITECTURE_PLAN.md` | Still open from Phase 0. |
