// Razorpay Checkout with server-side verification.
//
// 1. POST /api/payment/order   → the server creates the order (amount fixed on the server)
// 2. Razorpay Checkout opens with that order_id
// 3. POST /api/payment/verify  → the server checks the payment signature with the Key Secret
// 4. The server returns a signed, time-limited entitlement token
//
// The browser never decides on its own that a payment succeeded.
import { loadScript, CDN } from './loadScript'
import { RAZORPAY_KEY_ID, BRAND } from './config'

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data
}

/**
 * Opens Razorpay. Resolves with { paymentId, token, expiresAt } after the
 * server has verified the payment; rejects if the user closes the window,
 * the payment fails, or verification fails.
 */
export async function payWithRazorpay({ name, email, phone, description, onFailedAttempt }) {
  if (!RAZORPAY_KEY_ID) throw new Error('Payments are not configured yet. Please try again later.')
  const order = await post('/api/payment/order')
  await loadScript(CDN.razorpay)

  const response = await new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: order.keyId || RAZORPAY_KEY_ID,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: BRAND,
      description: description || 'ATS-friendly resume download',
      prefill: { name: name || '', email: email || '', contact: phone || '' },
      notes: { product: 'ats_resume_download' },
      theme: { color: '#2563eb' },
      handler: (resp) => {
        if (resp?.razorpay_payment_id && resp?.razorpay_signature) resolve(resp)
        else reject(new Error('Payment could not be confirmed.'))
      },
      modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
    })
    // The Razorpay window stays open after a failed attempt so the user can retry,
    // so we only report it here; the promise settles on success or on close.
    rzp.on('payment.failed', (resp) => {
      onFailedAttempt?.(resp?.error?.description || 'Payment failed. Please try another method.')
    })
    rzp.open()
  })

  try {
    return await post('/api/payment/verify', response)
  } catch (e) {
    const err = new Error(`${e.message} Payment ID: ${response.razorpay_payment_id}`)
    err.paymentId = response.razorpay_payment_id
    throw err
  }
}

/** Ask the server whether a stored entitlement token is still valid. */
export async function checkEntitlement(token) {
  if (!token) return { valid: false }
  try {
    return await post('/api/payment/entitlement', { token })
  } catch {
    return { valid: false }
  }
}

/** Restore access for a genuine earlier payment (looked up with Razorpay by the server). */
export async function recoverPayment(paymentId) {
  return post('/api/payment/recover', { payment_id: paymentId })
}
