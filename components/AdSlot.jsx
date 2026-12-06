'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { adStatus } from '@/lib/ads'

// Ads are managed by the admin at /admin and served from /api/ads.
// One request is shared by every ad slot on the page.
//
// Design system: every placement uses the same parts — a quiet "Sponsored"
// line with the advertiser, one media frame, the headline, an optional short
// description and one call to action — so the admin preview and the live site
// always look the same. The whole card is a single link.
let adsRequest = null
function loadAds() {
  if (!adsRequest) {
    adsRequest = fetch('/api/ads')
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({}))
  }
  return adsRequest
}

const isExternal = href => /^https?:\/\//.test(href || '')

/** "https://www.acme.com/x" → "acme.com"; internal links → '' */
export function displayHost(href) {
  if (!isExternal(href)) return ''
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function AdLink({ ad, className, children }) {
  const external = isExternal(ad.href)
  const label = `Sponsored${ad.brand ? ` by ${ad.brand}` : ''}: ${ad.title}. ${ad.cta}${external ? ' (opens in a new tab)' : ''}`
  if (external) {
    return (
      <a href={ad.href} target="_blank" rel="sponsored noopener noreferrer" className={className} aria-label={label}>
        {children}
      </a>
    )
  }
  return <Link href={ad.href || '/contact'} className={className} aria-label={label}>{children}</Link>
}

/** Quiet disclosure line: "SPONSORED · Brand". */
function AdMeta({ brand, tone = 'light', className = '' }) {
  const dark = tone === 'dark'
  return (
    <p className={`flex items-center gap-1.5 min-w-0 text-[10.5px] leading-none font-semibold uppercase tracking-[0.09em] ${dark ? 'text-slate-400' : 'text-slate-500'} ${className}`}>
      <span className="shrink-0">Sponsored</span>
      {brand && (
        <>
          <span aria-hidden="true" className="w-[3px] h-[3px] rounded-full bg-current opacity-70 shrink-0" />
          <span className={`truncate normal-case tracking-normal text-[11.5px] ${dark ? 'text-slate-200' : 'text-ink'}`}>{brand}</span>
        </>
      )}
    </p>
  )
}

// ─── Media ───────────────────────────────────────────────────────────────────
//
// The frame measures the uploaded image and its own box, then picks one of:
//   cover   – shapes nearly match: fill the frame (at most ~15% trimmed)
//   contain – shapes differ: show the whole image on a soft blurred copy of itself
//   logo    – small artwork / logos: whole image, padded on a plain plate
// Images are never stretched, and logos or text in a creative are never cut off.

const COVER_TOLERANCE = Math.log(1.15)
const LOGO_MAX_PX = 480

export function chooseFit(imgW, imgH, boxW, boxH) {
  if (!imgW || !imgH) return 'contain'
  if (Math.max(imgW, imgH) < LOGO_MAX_PX) return 'logo'
  if (!boxW || !boxH) return 'contain'
  return Math.abs(Math.log(imgW / imgH / (boxW / boxH))) <= COVER_TOLERANCE ? 'cover' : 'contain'
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function AdMedia({ src, plate = 'bg-slate-50', logoPad = 'p-[12%]', className = '', fallback }) {
  const boxRef = useRef(null)
  const imgRef = useRef(null)
  const [natural, setNatural] = useState(null) // { w, h } once loaded
  const [box, setBox] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0) // one retry for a temporary network error

  useEffect(() => { setNatural(null); setFailed(false); setAttempt(0) }, [src])

  const onError = () => {
    if (attempt === 0) setAttempt(1)
    else setFailed(true)
  }
  const imgSrc = attempt ? `${src}${src.includes('?') ? '&' : '?'}retry=1` : src

  // Re-measure when the frame changes size (responsive layouts, admin preview).
  useIsoLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // An image can finish loading (or fail) before React attaches onLoad/onError,
  // e.g. when it is cached or the page was server-rendered. Check once mounted.
  useEffect(() => {
    const img = imgRef.current
    if (!img || !img.complete) return
    if (img.naturalWidth) setNatural({ w: img.naturalWidth, h: img.naturalHeight })
    else onError()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgSrc])

  const showImage = src && !failed
  const fit = natural ? chooseFit(natural.w, natural.h, box?.w, box?.h) : null
  const imgClass =
    fit === 'cover' ? 'object-cover motion-safe:group-hover:scale-[1.03]'
    : fit === 'logo' ? `object-contain ${logoPad}`
    : 'object-contain'

  return (
    <div ref={boxRef} className={`relative overflow-hidden ${showImage ? plate : ''} ${className}`} data-fit={fit || undefined}>
      {showImage ? (
        <>
          {fit === 'contain' && (
            // Soft, blurred copy of the same image fills the empty space so the
            // frame reads as one picture, not a letterboxed attachment.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imgSrc} alt="" aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-60 saturate-150" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={imgRef} src={imgSrc} alt="" loading="lazy" decoding="async"
            onLoad={e => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={onError}
            className={`absolute inset-0 w-full h-full transition-[opacity,transform] duration-500 ${fit ? 'opacity-100' : 'opacity-0'} ${imgClass}`} />
        </>
      ) : fallback}
    </div>
  )
}

/** Shown when there is no image (or it fails to load): a clean brand plate. */
function BrandPlate({ ad, size = 'md' }) {
  const name = ad.brand || displayHost(ad.href) || ''
  const initial = (name || ad.title || 'A').trim().charAt(0).toUpperCase()
  const small = size === 'sm'
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-navy to-navy-dark text-white px-4 text-center">
      <span className={`flex items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/20 font-black ${small ? 'w-9 h-9 text-base rounded-lg' : 'w-12 h-12 text-xl'}`}>
        {initial}
      </span>
      {!small && name && <span className="max-w-full truncate text-sm font-semibold tracking-tight text-white/90">{name}</span>}
    </div>
  )
}

const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2'

// ─── Placements ──────────────────────────────────────────────────────────────

/** Hero column (200 px at lg, 300 px from xl): the page's featured, image-led sponsored card. */
function SideAd({ ad }) {
  return (
    <AdLink ad={ad}
      className={`group relative flex flex-col h-full bg-white rounded-2xl border border-navy/15 overflow-hidden shadow-[0_24px_60px_-24px_rgba(11,63,168,0.45)] transition-[border-color,box-shadow,transform] duration-200 hover:border-navy/30 hover:shadow-[0_28px_70px_-22px_rgba(11,63,168,0.55)] motion-safe:hover:-translate-y-0.5 ${focusRing}`}>
      {/* Accent strip marks this as the page's featured placement. */}
      <span aria-hidden="true" className="h-1 shrink-0 bg-gradient-to-r from-navy via-blue-500 to-sky-400" />
      <AdMeta brand={ad.brand} className="px-4 pt-3.5 pb-3" />
      {/* Starts at 4:3 and grows into any spare height, so a short ad becomes image-led instead of leaving a gap. */}
      <AdMedia src={ad.image} className="aspect-[4/3] grow border-y border-slate-100" fallback={<BrandPlate ad={ad} />} />
      <div className="flex flex-col px-4 pt-3.5 pb-4">
        <p className="font-extrabold text-ink text-[17px] xl:text-lg leading-[1.25] tracking-tight line-clamp-3 [overflow-wrap:anywhere]">{ad.title}</p>
        {ad.subtitle && <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 line-clamp-3 [overflow-wrap:anywhere]">{ad.subtitle}</p>}
        <span className="pt-4">
          <span className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-900/20 transition-colors group-hover:bg-navy-dark">
            <span className="truncate">{ad.cta}</span>
            <ArrowRight className="w-4 h-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
          </span>
        </span>
      </div>
    </AdLink>
  )
}

/**
 * Wide placement: a split creative (media | message) that stacks when its own
 * width is narrow. Uses a container query, so the admin preview shows exactly
 * the layout the site would show at that width.
 */
function BannerAd({ ad }) {
  const host = displayHost(ad.href)
  return (
    <AdLink ad={ad}
      className={`group block [container-type:inline-size] bg-white rounded-2xl border border-slate-200/90 overflow-hidden transition-[border-color,box-shadow] duration-200 hover:border-navy/25 hover:shadow-[0_16px_40px_-16px_rgba(11,63,168,0.25)] ${focusRing}`}>
      <div className="grid [@container(min-width:34rem)]:grid-cols-[min(38%,420px)_minmax(0,1fr)]">
        <AdMedia src={ad.image}
          className={`aspect-[16/9] max-h-56 w-full [@container(min-width:34rem)]:aspect-auto [@container(min-width:34rem)]:max-h-none [@container(min-width:34rem)]:min-h-[236px] [@container(min-width:34rem)]:h-full border-b border-slate-100 [@container(min-width:34rem)]:border-b-0 [@container(min-width:34rem)]:border-r`}
          fallback={<BrandPlate ad={ad} />} />
        <div className={`flex min-w-0 flex-col justify-center p-5 [@container(min-width:34rem)]:px-8 [@container(min-width:34rem)]:py-7`}>
          <AdMeta brand={ad.brand} />
          <p className={`mt-3 font-extrabold text-ink text-xl [@container(min-width:34rem)]:text-2xl leading-tight tracking-tight line-clamp-3 [overflow-wrap:anywhere]`}>{ad.title}</p>
          {ad.subtitle && <p className={`mt-2 max-w-[60ch] text-sm [@container(min-width:34rem)]:text-[15px] leading-relaxed text-slate-600 line-clamp-3 [overflow-wrap:anywhere]`}>{ad.subtitle}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex max-w-full items-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors group-hover:bg-navy-dark">
              <span className="truncate">{ad.cta}</span>
              <ArrowRight className="w-4 h-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
            </span>
            {host && <span className="min-w-0 truncate text-xs font-medium text-slate-500">{host}</span>}
          </div>
        </div>
      </div>
    </AdLink>
  )
}

/** Footer (dark background): compact sponsored row with a square thumbnail. */
function CompactAd({ ad }) {
  return (
    <AdLink ad={ad}
      className={`group flex w-full max-w-[280px] items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 transition-colors hover:border-white/20 hover:bg-white/[0.07] outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-footer-bg`}>
      <AdMedia src={ad.image} plate="bg-white" logoPad="p-1.5"
        className="w-14 h-14 shrink-0 rounded-lg" fallback={<BrandPlate ad={ad} size="sm" />} />
      <div className="min-w-0 flex-1">
        <AdMeta brand={ad.brand} tone="dark" />
        <p className="mt-1.5 text-sm font-semibold leading-snug text-white line-clamp-2 [overflow-wrap:anywhere]">{ad.title}</p>
        {ad.subtitle && <p className="mt-0.5 text-xs leading-snug text-slate-400 line-clamp-2 [overflow-wrap:anywhere]">{ad.subtitle}</p>}
        <span className="mt-2 inline-flex max-w-full items-center gap-1 text-xs font-semibold text-sky-300 transition-colors group-hover:text-white">
          <span className="truncate">{ad.cta}</span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-px motion-safe:group-hover:translate-x-px" />
        </span>
      </div>
    </AdLink>
  )
}

const VARIANTS = { side: SideAd, banner: BannerAd, compact: CompactAd }

/** Renders one ad as given (used by the admin preview and by AdSlot). */
export function AdPreview({ ad, variant = 'banner' }) {
  const Variant = VARIANTS[variant] || BannerAd
  return <Variant ad={ad} />
}

export default function AdSlot({ placement, variant = 'banner', className = '' }) {
  const [ad, setAd] = useState(undefined) // undefined = loading

  useEffect(() => {
    let alive = true
    loadAds().then(ads => alive && setAd(ads[placement] || null))
    return () => { alive = false }
  }, [placement])

  if (ad === undefined) return <div className={className} aria-hidden="true" />
  if (adStatus(ad) !== 'live') return null

  return (
    <aside className={className} aria-label="Advertisement">
      <AdPreview ad={ad} variant={variant} />
    </aside>
  )
}
