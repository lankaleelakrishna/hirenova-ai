import { NextResponse } from 'next/server'
import { paymentsConfigured, checkEntitlement } from '@/lib/server/payments'

export const dynamic = 'force-dynamic'

// POST { token } → { valid, paymentId?, expiresAt? }
export async function POST(request) {
  if (!paymentsConfigured()) return NextResponse.json({ valid: false })
  const body = await request.json().catch(() => ({}))
  const r = checkEntitlement(body?.token)
  return NextResponse.json(r.valid ? { valid: true, paymentId: r.paymentId, expiresAt: r.expiresAt } : { valid: false })
}
