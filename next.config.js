/** @type {import('next').NextConfig} */
// Resume processing runs in the browser. Server code: the admin Ad Manager
// (/admin, /api/ads, /api/admin/*) and payment verification (/api/payment/*).

// Baseline security headers. A Content-Security-Policy is not set yet: it must
// allow Razorpay Checkout, cdnjs (pdf.js, mammoth), Vercel Blob images and
// Google verification, and should be rolled out in report-only mode first.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")' },
]

const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/admin/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/api/payment/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
      { source: '/api/admin/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ]
  },
}

module.exports = nextConfig
