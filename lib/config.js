// ─────────────────────────────────────────────────────────────────────────────
// Site-wide settings. Resumes are processed in the browser; the server only
// creates/verifies payments and runs the admin Ad Manager.
// ─────────────────────────────────────────────────────────────────────────────

export const BRAND = 'HireNova AI'

// Price for converting + downloading an ATS-friendly resume.
export const PRICE_INR = 49            // shown to the user (₹)
export const ORIGINAL_PRICE_INR = 199  // struck-through "was" price
export const PRICE_PAISE = PRICE_INR * 100

// Razorpay public Key ID (rzp_live_... or rzp_test_...). Set it in .env:
//   NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_live_xxxxxxxx
// The Key SECRET goes only in the server variable RAZORPAY_KEY_SECRET (used by
// /api/payment/* to create orders and verify signatures) — never in frontend code.
export const RAZORPAY_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || ''

// When no key is set, `next dev` shows a "simulate payment" button so you can
// test the download. In a production build the button is never shown.
export const ALLOW_DEMO_PAYMENT = !RAZORPAY_KEY_ID && process.env.NODE_ENV !== 'production'
