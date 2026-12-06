import { NextResponse } from 'next/server'
import { adminConfigured, checkPassword, startSession, endSession } from '@/lib/server/adminAuth'
import { hit, isLimited, reset, clientIp } from '@/lib/server/rateLimit'

export const dynamic = 'force-dynamic'

// Failed-login protection: 5 wrong passwords per IP per 15 minutes, and 50 in
// total per server instance (slows down guessing from many addresses). While
// locked, even the right password is refused so the limit cannot be probed.
const PER_IP = { limit: 5, windowMs: 15 * 60 * 1000 }
const GLOBAL = { limit: 50, windowMs: 15 * 60 * 1000 }

const locked = (retryAfterSec) => NextResponse.json(
  { error: 'Too many wrong passwords. Please wait 15 minutes and try again.' },
  { status: 429, headers: { 'Retry-After': String(retryAfterSec || 900) } },
)

// POST { password } → logs in.  DELETE → logs out.
export async function POST(request) {
  if (!adminConfigured()) {
    return NextResponse.json({ error: 'Admin is not set up. Add ADMIN_PASSWORD to the environment variables.' }, { status: 503 })
  }
  const ipKey = `admin-fail:${clientIp(request)}`
  if (isLimited(ipKey, PER_IP) || isLimited('admin-fail:*', GLOBAL)) return locked()

  const { password } = await request.json().catch(() => ({}))
  if (!checkPassword(password)) {
    const r = hit(ipKey, PER_IP)
    hit('admin-fail:*', GLOBAL)
    await new Promise((res) => setTimeout(res, 1000)) // slow down password guessing
    if (!r.ok || r.remaining === 0) return locked(r.retryAfterSec)
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 })
  }
  reset(ipKey)
  await startSession()
  return NextResponse.json({ ok: true })
}

export async function DELETE() {
  await endSession()
  return NextResponse.json({ ok: true })
}
