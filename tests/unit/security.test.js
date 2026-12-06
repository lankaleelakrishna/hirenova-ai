// Payment verification, entitlement tokens, admin login protection and upload
// validation. Razorpay's API is never called: fetch is stubbed where needed.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import crypto from 'crypto'
import { sniffImageType } from '../../lib/fileSignature.js'

const SECRET = 'test_secret_not_real'
const sign = (o, p, s = SECRET) => crypto.createHmac('sha256', s).update(`${o}|${p}`).digest('hex')

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('NEXT_PUBLIC_RAZORPAY_KEY_ID', 'rzp_test_placeholder')
  vi.stubEnv('RAZORPAY_KEY_SECRET', SECRET)
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

const req = (url, body, ip = '10.0.0.1') => new Request(`http://localhost${url}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) })

describe('Razorpay signature verification', () => {
  it('accepts a correct signature and rejects tampering', async () => {
    const { verifyCheckoutSignature } = await import('../../lib/server/payments.js')
    expect(verifyCheckoutSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: sign('order_1', 'pay_1') })).toBe(true)
    expect(verifyCheckoutSignature({ orderId: 'order_1', paymentId: 'pay_2', signature: sign('order_1', 'pay_1') })).toBe(false)
    expect(verifyCheckoutSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: sign('order_1', 'pay_1', 'other') })).toBe(false)
    expect(verifyCheckoutSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: '' })).toBe(false)
    expect(verifyCheckoutSignature({ orderId: 'order_1', paymentId: 'pay_1', signature: 'x'.repeat(64) })).toBe(false)
  })
})

describe('entitlement tokens', () => {
  it('valid token round-trips; expired, tampered and foreign tokens are rejected', async () => {
    const { issueEntitlement, checkEntitlement, ENTITLEMENT_TTL_MS } = await import('../../lib/server/payments.js')
    const now = 1_800_000_000_000
    const { token } = issueEntitlement({ paymentId: 'pay_abc', orderId: 'order_x' }, { now })
    expect(checkEntitlement(token, { now })).toMatchObject({ valid: true, paymentId: 'pay_abc' })
    expect(checkEntitlement(token, { now: now + ENTITLEMENT_TTL_MS + 1 })).toMatchObject({ valid: false, reason: 'expired' })
    const [payload, sig] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ pid: 'pay_free', exp: now + 1e9, v: 1 })).toString('base64url')
    expect(checkEntitlement(`${forged}.${sig}`, { now }).valid).toBe(false)
    expect(checkEntitlement(`${payload}.${sig.slice(0, -2)}xx`, { now }).valid).toBe(false)
    expect(checkEntitlement(token, { now, secret: 'different' }).valid).toBe(false)
    expect(checkEntitlement('garbage', { now }).valid).toBe(false)
  })
})

describe('payment routes', () => {
  it('order: amount is fixed by the server, whatever the client sends', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ id: 'order_T1', amount: 9900, currency: 'INR' }), { status: 200 }) }))
    const { POST } = await import('../../app/api/payment/order/route.js')
    const res = await POST(req('/api/payment/order', { amount: 1 }))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ orderId: 'order_T1', amount: 9900 })
    expect(calls[0].url).toBe('https://api.razorpay.com/v1/orders')
    expect(calls[0].body.amount).toBe(9900)
    vi.unstubAllGlobals()
  })
  it('order: 503 when the Key Secret is not configured (no silent fallback to unverified payments)', async () => {
    vi.stubEnv('RAZORPAY_KEY_SECRET', '')
    const { POST } = await import('../../app/api/payment/order/route.js')
    expect((await POST(req('/api/payment/order', {}, '10.0.0.2'))).status).toBe(503)
  })
  it('verify: valid signature → token; forged signature → 400 and no token', async () => {
    const { POST } = await import('../../app/api/payment/verify/route.js')
    const ok = await POST(req('/api/payment/verify', { razorpay_order_id: 'order_9', razorpay_payment_id: 'pay_9', razorpay_signature: sign('order_9', 'pay_9') }, '10.0.0.3'))
    expect(ok.status).toBe(200)
    const body = await ok.json()
    expect(body.paymentId).toBe('pay_9')
    expect(body.token).toBeTruthy()
    const bad = await POST(req('/api/payment/verify', { razorpay_order_id: 'order_9', razorpay_payment_id: 'pay_9', razorpay_signature: 'forged' }, '10.0.0.3'))
    expect(bad.status).toBe(400)
    expect((await bad.json()).token).toBeUndefined()
  })
  it('entitlement: only server-issued tokens are valid', async () => {
    const { issueEntitlement } = await import('../../lib/server/payments.js')
    const { POST } = await import('../../app/api/payment/entitlement/route.js')
    const { token } = issueEntitlement({ paymentId: 'pay_e' })
    expect(await (await POST(req('/api/payment/entitlement', { token }))).json()).toMatchObject({ valid: true, paymentId: 'pay_e' })
    expect(await (await POST(req('/api/payment/entitlement', { token: 'made.up' }))).json()).toEqual({ valid: false })
  })
  it('recover: accepts only captured payments of the right amount', async () => {
    const payments = {
      pay_GOOD001: { id: 'pay_GOOD001', status: 'captured', amount: 9900, currency: 'INR', order_id: null },
      pay_LOW0001: { id: 'pay_LOW0001', status: 'captured', amount: 100, currency: 'INR' },
      pay_FAIL001: { id: 'pay_FAIL001', status: 'failed', amount: 9900, currency: 'INR' },
    }
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const id = url.split('/').pop()
      return payments[id] ? new Response(JSON.stringify(payments[id]), { status: 200 }) : new Response(JSON.stringify({ error: { description: 'not found' } }), { status: 404 })
    }))
    const { POST } = await import('../../app/api/payment/recover/route.js')
    const r = (id, ip) => POST(req('/api/payment/recover', { payment_id: id }, ip))
    expect((await r('pay_GOOD001', '10.1.0.1')).status).toBe(200)
    expect((await r('pay_LOW0001', '10.1.0.2')).status).toBe(400)
    expect((await r('pay_FAIL001', '10.1.0.3')).status).toBe(400)
    expect((await r('pay_MISSING1', '10.1.0.4')).status).toBe(400)
    expect((await r('../../orders', '10.1.0.5')).status).toBe(400)
    vi.unstubAllGlobals()
  })
  it('recover: rate limited per IP', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
    const { POST } = await import('../../app/api/payment/recover/route.js')
    const statuses = []
    for (let i = 0; i < 12; i++) statuses.push((await POST(req('/api/payment/recover', { payment_id: 'pay_XXXXXXXX' }, '10.9.9.9'))).status)
    expect(statuses.slice(0, 10).every((s) => s === 400)).toBe(true)
    expect(statuses.slice(10)).toEqual([429, 429])
    vi.unstubAllGlobals()
  })
})

describe('admin login protection', () => {
  beforeEach(() => {
    vi.doMock('../../lib/server/adminAuth.js', () => ({
      adminConfigured: () => true,
      checkPassword: (p) => p === 'correct-horse',
      startSession: () => {},
      endSession: () => {},
    }))
    vi.spyOn(globalThis, 'setTimeout').mockImplementation((fn) => { fn(); return 0 })
  })
  it('locks an IP after 5 wrong passwords, even for the right password', async () => {
    const { POST } = await import('../../app/api/admin/login/route.js')
    const login = (password, ip = '10.2.0.1') => POST(req('/api/admin/login', { password }, ip))
    const statuses = []
    for (let i = 0; i < 5; i++) statuses.push((await login('wrong')).status)
    expect(statuses).toEqual([401, 401, 401, 401, 429])
    expect((await login('correct-horse')).status).toBe(429)
    expect((await login('correct-horse', '10.2.0.2')).status).toBe(200) // other users unaffected
  })
  it('a successful login resets the counter', async () => {
    const { POST } = await import('../../app/api/admin/login/route.js')
    const login = (password) => POST(req('/api/admin/login', { password }, '10.3.0.1'))
    for (let i = 0; i < 3; i++) await login('wrong')
    expect((await login('correct-horse')).status).toBe(200)
    for (let i = 0; i < 4; i++) expect((await login('wrong')).status).toBe(401)
  })
})

describe('rate limiter', () => {
  it('sliding window', async () => {
    const { hit } = await import('../../lib/server/rateLimit.js')
    const o = { limit: 2, windowMs: 1000 }
    expect(hit('k', { ...o, now: 0 }).ok).toBe(true)
    expect(hit('k', { ...o, now: 100 }).ok).toBe(true)
    expect(hit('k', { ...o, now: 200 })).toMatchObject({ ok: false, retryAfterSec: 1 })
    expect(hit('k', { ...o, now: 1100 }).ok).toBe(true)
  })
})

describe('image upload signatures', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
  const gif = new TextEncoder().encode('GIF89a......')
  const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ')
  const html = new TextEncoder().encode('<script>alert(1)</script>')
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')
  it('identifies real images', () => expect([png, jpg, gif, webp].map(sniffImageType)).toEqual(['image/png', 'image/jpeg', 'image/gif', 'image/webp']))
  it('rejects HTML/SVG disguised as images', () => expect([html, svg].map(sniffImageType)).toEqual([null, null]))
})
