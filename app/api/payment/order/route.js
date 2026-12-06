import { NextResponse } from 'next/server'
import { paymentsConfigured, createOrder } from '@/lib/server/payments'
import { hit, clientIp } from '@/lib/server/rateLimit'

export const dynamic = 'force-dynamic'

// POST → { orderId, amount, currency, keyId }. The amount is fixed on the server.
export async function POST(request) {
  const rl = hit(`order:${clientIp(request)}`, { limit: 20, windowMs: 10 * 60 * 1000 })
  if (!rl.ok) return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } })
  if (!paymentsConfigured()) return NextResponse.json({ error: 'Payments are not configured yet. Please try again later.' }, { status: 503 })
  try {
    return NextResponse.json(await createOrder())
  } catch {
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 502 })
  }
}
