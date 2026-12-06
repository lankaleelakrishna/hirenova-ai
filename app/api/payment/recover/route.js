import { NextResponse } from 'next/server'
import { paymentsConfigured, verifyPaymentById, issueEntitlement } from '@/lib/server/payments'
import { hit, clientIp } from '@/lib/server/rateLimit'

export const dynamic = 'force-dynamic'

// POST { payment_id } → { token, paymentId, expiresAt } for a genuine, captured
// payment of the product price. Restores access for payments made before
// server-side verification existed (or when the browser lost the verify step).
export async function POST(request) {
  const rl = hit(`recover:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60 * 1000 })
  if (!rl.ok) return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } })
  if (!paymentsConfigured()) return NextResponse.json({ error: 'Payments are not configured.' }, { status: 503 })
  const body = await request.json().catch(() => ({}))
  try {
    const r = await verifyPaymentById(body?.payment_id)
    if (!r.ok) return NextResponse.json({ error: 'This payment could not be confirmed.' }, { status: 400 })
    return NextResponse.json({ paymentId: r.payment.id, ...issueEntitlement({ paymentId: r.payment.id, orderId: r.payment.orderId }) })
  } catch (e) {
    return NextResponse.json({ error: 'This payment could not be confirmed.' }, { status: e?.status === 404 ? 400 : 502 })
  }
}
