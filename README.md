# HireNova AI — Frontend-only ATS Resume Checker

This version has **no backend**: no API routes, no database, no AI API calls, no email server.
Everything runs in the user's browser.

## User flow

1. **Upload** a resume (PDF, Word `.docx`, LaTeX `.tex` or plain `.txt`) or paste the text on `/scan`, with an optional target role.
2. **ATS score (free).** The resume is read in the browser and scored out of 100. The user sees a breakdown, strengths, weaknesses, recommendations and missing keywords.
3. **Convert (paid).** The user picks one of **224 LaTeX templates** and clicks **Pay ₹49 & Download**, which opens Razorpay Checkout.
4. **Download.** When the payment succeeds, the resume is converted into a clean, single-column ATS-friendly **LaTeX** file and downloaded automatically. On the same page the user can switch templates, **Open in Overleaf** (compiles to PDF in one click), download a Word version, or view/copy the LaTeX source.

## LaTeX templates

`lib/templates.js` generates the catalogue: 14 layouts × 16 colour palettes = 224 templates, with 12 TeX fonts rotated across them. Every template is ATS-safe: one column, no tables/images/icons, standard headings, no hyphenation, and `\pdfgentounicode` so the compiled PDF copies and parses as the original words.

- Latin text compiles with **pdfLaTeX**. Resumes with ₹ or an Indian script compile with **LuaLaTeX** (the `.tex` says so in its first lines, and "Open in Overleaf" sets the compiler).
- Hindi, Bengali, Punjabi, Gujarati, Oriya, Tamil and Malayalam use GNU FreeSerif, which ships with TeX Live and Overleaf. **Telugu** is not in TeX Live, so those resumes download as a `.zip` (`main.tex` + `fonts/NotoSansTelugu-*.ttf` from `public/fonts`). Kannada has no bundled font yet: its text is kept in the source, with a comment explaining how to add a font.
- `.tex` **uploads** are read by `lib/latexText.js`, which understands plain `article` resumes, Jake's résumé, moderncv, awesome-cv and this site's own output.

## Setup

```bash
yarn install        # or npm install
cp .env.example .env
# put your Razorpay Key ID in .env
yarn dev            # http://localhost:3000/scan
yarn build && yarn start
```

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay **Key ID** (`rzp_test_…` or `rzp_live_…`). Never put the Key Secret here. |
| `NEXT_PUBLIC_BASE_URL` | Your site URL (for SEO / sitemap). |

If no Razorpay key is set, `yarn dev` simulates a successful payment so you can test the download. A production build never does this.

**Important Razorpay setting:** because there's no server to create orders, turn on **automatic payment capture** in the Razorpay Dashboard (Account & Settings → Payment Capture). Otherwise payments stay "authorized" and Razorpay refunds them automatically.

## Ad Manager (admin only)

Advertisements in the 3 ad slots (home hero card, home wide banner, footer card) are managed at **`/admin`**. Only someone with the admin password can log in, upload images and change ads; visitors can only see them.

Setup on Vercel:

1. **Password:** Project → Settings → Environment Variables → add `ADMIN_PASSWORD` (use a long, random password).
2. **Storage:** Project → Storage → Create → **Blob** (choose *public* access) → connect it to the project. Vercel adds `BLOB_READ_WRITE_TOKEN` automatically.
3. Redeploy, then open `https://your-site/admin`.

Saved changes appear on the site within about a minute. Until the first save, the slots show the defaults in `lib/ads.js`.

For local testing, put `ADMIN_PASSWORD` and the Blob store's `BLOB_READ_WRITE_TOKEN` in `.env.local` and restart `npm run dev`. Without the token you can log in and look around, but not save or upload.

| File | What it does |
|---|---|
| `app/admin/page.js` | Admin login + Ad Manager screen |
| `components/AdSlot.jsx` | Shows an ad slot on the site |
| `lib/ads.js` | Ad placements, defaults and validation |
| `lib/server/adminAuth.js` | Admin password check and login cookie |
| `lib/server/adStore.js` | Saves ads and images in Vercel Blob |
| `app/api/ads`, `app/api/admin/*` | Public ads feed, and admin-only login / save / upload |

## Changing the price

Edit `lib/config.js` (`PRICE_INR`, `ORIGINAL_PRICE_INR`). The scan page, homepage and pricing section all read from it.

## Where the logic lives

| File | What it does |
|---|---|
| `lib/extractText.js` | Validates uploads and reads text from PDF (pdf.js), DOCX (mammoth), TEX and TXT in the browser |
| `lib/latexText.js` | Reads the text of a `.tex` resume |
| `lib/ats.js` | Splits the resume into sections and calculates the ATS score and tips |
| `lib/atsResume.js` | Builds the ATS-friendly resume model from the candidate's own words |
| `lib/templates.js` | The 224-template catalogue (layouts × palettes × fonts) |
| `lib/atsLatex.js` | Writes the LaTeX for a template; download, `.zip` bundle and Open in Overleaf |
| `lib/atsDocx.js` | Writes the Word version |
| `lib/zip.js` | Tiny ZIP writer for the `.tex` + fonts bundle |
| `lib/payment.js` | Opens Razorpay Checkout |
| `lib/config.js` | Price and Razorpay key |
| `components/TemplatePicker.jsx` | Template chooser with layout/colour filters and search |
| `app/scan/page.js` | The upload → score → pay → download page |

pdf.js, mammoth and Razorpay Checkout load from their CDNs when they're needed. Overleaf is only contacted when the user clicks **Open in Overleaf**.

## Tests

```bash
npm test                                   # unit + integration (no TeX needed)
LATEX_DOCKER=<container> npm run test:latex   # really compile templates with TeX Live in Docker
LATEX_LOCAL=1 npm run test:latex              # …or with pdflatex/lualatex on your PATH
LATEX_ALL=1 LATEX_DOCKER=<container> npm run test:latex   # every template × every resume
```

A TeX Live container for the compile test: `docker run -d --name hn-tex alpine sleep infinity && docker exec hn-tex apk add texlive texlive-luatex texmf-dist-latexextra texmf-dist-fontsextra texmf-dist-fontsrecommended poppler-utils`.

## Limitation of a frontend-only payment

With no server, the site can't verify a payment's signature. A technical user could use browser dev tools to trigger the download without paying. That's acceptable for a low-priced instant download. To close the gap later, add one small serverless function that creates the Razorpay order and verifies the signature before the download is allowed.
