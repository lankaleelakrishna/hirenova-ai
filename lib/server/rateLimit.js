import 'server-only'

// Simple in-memory rate limiter (per server instance).
//
// Limitation: on Vercel each serverless instance has its own memory, so limits
// are per instance, not global. It still stops rapid guessing from one client
// hitting one instance. For a global limit, back this with a shared store
// (e.g. Vercel KV / Upstash Redis) — see the completion report.

const buckets = new Map()

/**
 * Count one event for `key`. Returns whether it is allowed.
 * @param {string} key
 * @param {{ limit: number, windowMs: number, now?: number }} opts
 * @returns {{ ok: boolean, remaining: number, retryAfterSec: number }}
 */
export function hit(key, { limit, windowMs, now = Date.now() }) {
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs)
  if (arr.length >= limit) {
    buckets.set(key, arr)
    return { ok: false, remaining: 0, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - arr[0])) / 1000)) }
  }
  arr.push(now)
  buckets.set(key, arr)
  if (buckets.size > 10000) for (const k of buckets.keys()) { buckets.delete(k); if (buckets.size <= 5000) break }
  return { ok: true, remaining: limit - arr.length, retryAfterSec: 0 }
}

/** Is `key` currently over the limit (without counting a new event)? */
export function isLimited(key, { limit, windowMs, now = Date.now() }) {
  return (buckets.get(key) || []).filter((t) => now - t < windowMs).length >= limit
}

export function reset(key) {
  buckets.delete(key)
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(request) {
  const h = request.headers
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown'
}
