# HireNova AI — Frontend-only ATS Resume Checker

This version has **no backend**: no API routes, no database, no AI API calls, no email server.
Everything runs in the user's browser.

## User flow

1. **Upload** a resume (PDF or DOCX) or paste the text on `/scan`, with an optional target role.
2. **ATS score (free).** The resume is read in the browser and scored out of 100. The user sees a breakdown, strengths, weaknesses, recommendations and missing keywords.
3. **Convert (paid).** The user clicks **Pay ₹49 & Download**, which opens Razorpay Checkout.
4. **Download.** When the payment succeeds, the resume is converted into a clean, single-column ATS-friendly PDF and downloaded automatically. A **Download again** button stays available for the rest of the browser session.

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
| `lib/extractText.js` | Reads text from PDF (pdf.js) and DOCX (mammoth) in the browser |
| `lib/ats.js` | Splits the resume into sections and calculates the ATS score and tips |
| `lib/atsResume.js` | Builds the ATS-friendly resume and creates the PDF (jsPDF) |
| `lib/payment.js` | Opens Razorpay Checkout |
| `lib/config.js` | Price and Razorpay key |
| `app/scan/page.js` | The upload → score → pay → download page |

pdf.js, mammoth, jsPDF and Razorpay Checkout load from their CDNs when they're needed, so they aren't in `package.json`.

## Limitation of a frontend-only payment

With no server, the site can't verify a payment's signature. A technical user could use browser dev tools to trigger the download without paying. That's acceptable for a low-priced instant download. To close the gap later, add one small serverless function that creates the Razorpay order and verifies the signature before the download is allowed.
