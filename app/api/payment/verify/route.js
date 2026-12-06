import { NextResponse } from 'next/server'
import { paymentsConfigured, verifyCheckoutSignature, issueEntitlement } from '@/lib/server/payments'
import { hit, clientIp } from '@/lib/server/rateLimit'

export const dynamic = 'force-dynamic'

// POST { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// → { token, paymentId, expiresAt } only when the signature is valid.
export async function POST(request) {
  const rl = hit(`verify:${clientIp(request)}`, { limit: 30, windowMs: 10 * 60 * 1000 })
  if (!rl.ok) return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } })
  if (!paymentsConfigured()) return NextResponse.json({ error: 'Payments are not configured.' }, { status: 503 })
  const body = await request.json().catch(() => ({}))
  const orderId = body?.razorpay_order_id
  const paymentId = body?.razorpay_payment_id
  if (!verifyCheckoutSignature({ orderId, paymentId, signature: body?.razorpay_signature })) {
    return NextResponse.json({ error: 'We could not verify this payment. If money was deducted, contact support with your payment ID.' }, { status: 400 })
  }
  return NextResponse.json({ paymentId, ...issueEntitlement({ paymentId, orderId }) })
}
