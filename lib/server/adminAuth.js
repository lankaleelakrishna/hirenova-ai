import 'server-only'
import crypto from 'crypto'
import { cookies } from 'next/headers'

// Admin login for /admin. The password is set in the ADMIN_PASSWORD
// environment variable (Vercel → Project → Settings → Environment Variables).
// After login, the browser gets a signed, httpOnly cookie valid for 7 days.

export const COOKIE = 'hn_admin'
const MAX_AGE = 60 * 60 * 24 * 7

function secret() {
  return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || ''
}

export function adminConfigured() {
  return !!process.env.ADMIN_PASSWORD
}

function sign(value) {
  return crypto.createHmac('sha256', secret()).update(value).digest('hex')
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest()
  const hb = crypto.createHash('sha256').update(String(b)).digest()
  return crypto.timingSafeEqual(ha, hb)
}

export function checkPassword(password) {
  return adminConfigured() && safeEqual(password || '', process.env.ADMIN_PASSWORD)
}

// cookies() is async in Next 15+; awaiting it also works in Next 14.
export async function startSession() {
  const exp = String(Date.now() + MAX_AGE * 1000)
  ;(await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: MAX_AGE,
  })
}

export async function endSession() {
  ;(await cookies()).delete(COOKIE)
}

export async function isAdmin() {
  if (!adminConfigured()) return false
  const raw = (await cookies()).get(COOKIE)?.value || ''
  const [exp, sig] = raw.split('.')
  if (!exp || !sig || Number(exp) < Date.now()) return false
  return safeEqual(sig, sign(exp))
}
