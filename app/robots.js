// app/robots.js — served at /robots.txt
const BASE = process.env.NEXT_PUBLIC_BASE_URL || 'https://gethirenova.com'

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/_next/', '/admin', '/api/'] }],
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  }
}
