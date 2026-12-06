// ─────────────────────────────────────────────────────────────────────────────
// Sponsored ad placements.
//
// The admin changes ads at /admin; those are saved in Vercel Blob storage.
// The values below are only the DEFAULTS, used until the admin saves for the
// first time (or when storage is not connected, e.g. in local dev).
//
// Each ad:
//   enabled   – false hides the slot completely
//   title     – headline
//   subtitle  – one short line (optional)
//   cta       – button text
//   href      – where the ad links to: https://… or a page on this site like /contact
//   image     – image URL (uploaded from /admin) — optional
//   brand     – advertiser name shown on the wide banner when there's no image
//   start/end – optional dates (YYYY-MM-DD); the ad only shows between them
// ─────────────────────────────────────────────────────────────────────────────

export const PLACEMENTS = [
  { key: 'hero-side', variant: 'side', name: 'Hero side card', where: 'Home page, right of the main headline (desktop only)', imageHint: 'Landscape photo or creative, 4:3 (about 800 × 600 px). Logos also work' },
  { key: 'home-banner', variant: 'banner', name: 'Wide banner', where: 'Home page, between "3 Steps" and Pricing', imageHint: 'Wide photo or creative, about 16:9 (1200 × 675 px). Logos also work' },
  { key: 'footer', variant: 'compact', name: 'Footer card', where: 'Footer of every page', imageHint: 'Square logo or image, about 200 × 200 px' },
]

export const ADS = {
  'hero-side': {
    enabled: true,
    title: 'Build a Better Career with Top Companies',
    subtitle: 'Your brand could be here.',
    cta: 'Advertise Here',
    href: '/contact',
    image: '',
    brand: '',
    start: '',
    end: '',
  },
  'home-banner': {
    enabled: true,
    title: 'Reach 1000+ Job Seekers Every Month',
    subtitle: 'Promote your course, job portal or training program here.',
    cta: 'Advertise With Us',
    href: '/contact',
    image: '',
    brand: 'Your Brand',
    start: '',
    end: '',
  },
  footer: {
    enabled: true,
    title: 'Find Your Next Opportunity',
    subtitle: '',
    cta: 'Advertise Here',
    href: '/contact',
    image: '',
    brand: '',
    start: '',
    end: '',
  },
}

const FIELDS = ['title', 'subtitle', 'cta', 'href', 'image', 'brand', 'start', 'end']
const MAX_LEN = { title: 120, subtitle: 200, cta: 40, href: 500, image: 500, brand: 40, start: 10, end: 10 }

function safeUrl(v) {
  if (!v) return ''
  if (v.startsWith('/') && !v.startsWith('//')) return v
  try {
    const u = new URL(v)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''
  } catch {
    return ''
  }
}

/** Keeps only known placements and fields, trims text, and drops unsafe links. */
export function sanitizeAds(input) {
  const out = {}
  for (const { key } of PLACEMENTS) {
    const src = (input && typeof input[key] === 'object' && input[key]) || {}
    const ad = { ...ADS[key], enabled: src.enabled === undefined ? ADS[key].enabled : !!src.enabled }
    for (const f of FIELDS) {
      if (src[f] === undefined) continue
      ad[f] = String(src[f] ?? '').trim().slice(0, MAX_LEN[f])
    }
    ad.href = safeUrl(ad.href) || '/contact'
    ad.image = safeUrl(ad.image)
    for (const d of ['start', 'end']) if (ad[d] && !/^\d{4}-\d{2}-\d{2}$/.test(ad[d])) ad[d] = ''
    out[key] = ad
  }
  return out
}

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 'live' | 'scheduled' | 'expired' | 'off' */
export function adStatus(ad) {
  if (!ad || !ad.enabled) return 'off'
  const t = today()
  if (ad.start && t < ad.start) return 'scheduled'
  if (ad.end && t > ad.end) return 'expired'
  return 'live'
}
