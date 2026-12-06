import 'server-only'
import crypto from 'crypto'
import { PRICE_PAISE } from '@/lib/config'

// Server-side Razorpay: orders are created here (the amount is fixed on the
// server), and the payment signature is verified here with the Key Secret.
// Only after verification does the browser get a signed, time-limited
// download entitlement. The browser's own "paid" flag is never trusted.
//
// Environment (server only, never NEXT_PUBLIC_):
//   RAZORPAY_KEY_SECRET   required for live payments
//   PAYMENT_TOKEN_SECRET  optional; signs entitlements (default: derived from the key secret)

export const ENTITLEMENT_TTL_MS = 24 * 60 * 60 * 1000
const API = 'https://api.razorpay.com/v1'

export function paymentsConfigured() {
  return !!(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
}

const keyId = () => process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || ''
const keySecret = () => process.env.RAZORPAY_KEY_SECRET || ''
const tokenSecret = () => process.env.PAYMENT_TOKEN_SECRET || crypto.createHmac('sha256', keySecret()).update('hirenova-entitlement-v1').digest('hex')

function safeEqualHex(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8')
  const bb = Buffer.from(String(b || ''), 'utf8')
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb)
}

async function razorpay(path, init = {}) {
  const auth = Buffer.from(`${keyId()}:${keySecret()}`).toString('base64')
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    cache: 'no-store',
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(body?.error?.description || `Razorpay error ${res.status}`)
    err.status = res.status
    throw err
  }
  return body
}

/** Create an order for the fixed product price. The client cannot change the amount. */
export async function createOrder() {
  const order = await razorpay('/orders', {
    method: 'POST',
    body: JSON.stringify({ amount: PRICE_PAISE, currency: 'INR', receipt: `hn_${Date.now().toString(36)}`, notes: { product: 'ats_resume_download' } }),
  })
  return { orderId: order.id, amount: order.amount, currency: order.currency, keyId: keyId() }
}

/** Razorpay checkout signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyCheckoutSignature({ orderId, paymentId, signature }, secret = keySecret()) {
  if (!orderId || !paymentId || !signature || !secret) return false
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex')
  return safeEqualHex(expected, signature)
}

/** Is this an order we created for this product at the right price? */
export async function fetchOrder(orderId) {
  return razorpay(`/orders/${encodeURIComponent(orderId)}`)
}

/**
 * Look up a payment directly with Razorpay (used to restore access for
 * payments made before server verification existed, or when the browser lost
 * the verification step). Accepts only captured/authorized payments for the
 * product price in INR.
 */
export async function verifyPaymentById(paymentId) {
  if (!/^pay_[A-Za-z0-9]{6,40}$/.test(paymentId || '')) return { ok: false, reason: 'invalid_id' }
  const p = await razorpay(`/payments/${encodeURIComponent(paymentId)}`)
  if (!['captured', 'authorized'].includes(p.status)) return { ok: false, reason: `status_${p.status}` }
  if (p.amount !== PRICE_PAISE || p.currency !== 'INR') return { ok: false, reason: 'amount_mismatch' }
  return { ok: true, payment: { id: p.id, orderId: p.order_id || null } }
}

// ── entitlement tokens ───────────────────────────────────────────────────────

const b64url = (buf) => Buffer.from(buf).toString('base64url')

/** Signed, time-limited proof that a payment was verified on the server. */
export function issueEntitlement({ paymentId, orderId = null }, { now = Date.now(), secret = tokenSecret() } = {}) {
  const payload = b64url(JSON.stringify({ pid: paymentId, oid: orderId, exp: now + ENTITLEMENT_TTL_MS, v: 1 }))
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  return { token: `${payload}.${sig}`, expiresAt: now + ENTITLEMENT_TTL_MS }
}

/** @returns {{ valid: boolean, paymentId?: string, expiresAt?: number, reason?: string }} */
export function checkEntitlement(token, { now = Date.now(), secret = tokenSecret() } = {}) {
  const [payload, sig] = String(token || '').split('.')
  if (!payload || !sig) return { valid: false, reason: 'malformed' }
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  if (!safeEqualHex(expected, sig)) return { valid: false, reason: 'bad_signature' }
  let data
  try { data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) } catch { return { valid: false, reason: 'malformed' } }
  if (!data?.pid || typeof data.exp !== 'number') return { valid: false, reason: 'malformed' }
  if (data.exp < now) return { valid: false, reason: 'expired' }
  return { valid: true, paymentId: data.pid, expiresAt: data.exp }
}
