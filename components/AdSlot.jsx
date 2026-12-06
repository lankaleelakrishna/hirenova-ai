'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Building2, Briefcase, GraduationCap } from 'lucide-react'
import { adStatus } from '@/lib/ads'

// Ads are managed by the admin at /admin and served from /api/ads.
// One request is shared by every ad slot on the page.
let adsRequest = null
function loadAds() {
  if (!adsRequest) {
    adsRequest = fetch('/api/ads')
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({}))
  }
  return adsRequest
}

function AdLink({ href, className, children, label }) {
  const external = /^https?:\/\//.test(href)
  if (external) {
    return (
      <a href={href} target="_blank" rel="sponsored noopener noreferrer" className={className} aria-label={label}>
        {children}
      </a>
    )
  }
  return <Link href={href} className={className} aria-label={label}>{children}</Link>
}

function SponsoredTag({ dark = false }) {
  return (
    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md ${
      dark ? 'bg-amber-300 text-amber-950' : 'bg-blue-100 text-navy'
    }`}>
      Sponsored
    </span>
  )
}

/** Tall card used beside the hero. */
function SideAd({ ad }) {
  return (
    <AdLink href={ad.href} label={ad.title}
      className="group flex flex-col h-full min-h-[300px] bg-white/90 backdrop-blur rounded-2xl border border-blue-100 shadow-xl shadow-blue-900/5 overflow-hidden hover:-translate-y-1 transition-transform">
      <div className="p-4 pb-3">
        <SponsoredTag />
        <p className="mt-3 font-extrabold text-ink text-lg leading-snug">{ad.title}</p>
        {ad.subtitle && <p className="mt-1 text-xs text-slate-500">{ad.subtitle}</p>}
        <span className="mt-3 inline-flex items-center gap-1.5 bg-navy group-hover:bg-navy-dark text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors">
          {ad.cta} <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="relative flex-1 min-h-[120px] bg-gradient-to-b from-sky-100 to-blue-300 overflow-hidden">
        {ad.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ad.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-1.5 px-3">
            <div className="w-8 h-20 bg-blue-900/70 rounded-t-sm" />
            <div className="w-12 h-32 bg-blue-900/80 rounded-t-sm grid grid-cols-3 gap-1 p-1.5">
              {Array.from({ length: 15 }).map((_, i) => <span key={i} className="bg-sky-200/40 rounded-[1px]" />)}
            </div>
            <div className="w-10 h-24 bg-blue-800/70 rounded-t-sm" />
            <Building2 className="absolute top-4 right-4 w-6 h-6 text-white/70" />
          </div>
        )}
      </div>
    </AdLink>
  )
}

/** Wide banner between sections. */
function BannerAd({ ad }) {
  return (
    <AdLink href={ad.href} label={ad.title}
      className="group relative flex flex-col md:flex-row md:items-center gap-5 bg-gradient-to-r from-blue-50 via-white to-blue-100 border border-blue-100 rounded-2xl px-6 py-6 md:py-5 overflow-hidden shadow-sm hover:shadow-lg transition-shadow">
      <div className="md:w-28 shrink-0"><SponsoredTag dark /></div>
      <div className="flex-1">
        <p className="font-extrabold text-ink text-xl md:text-2xl leading-tight">{ad.title}</p>
        {ad.subtitle && <p className="mt-1 text-sm text-slate-600">{ad.subtitle}</p>}
      </div>
      <span className="self-start md:self-center inline-flex items-center gap-2 bg-navy group-hover:bg-navy-dark text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors shrink-0">
        {ad.cta} <ArrowRight className="w-4 h-4" />
      </span>
      <div className="hidden md:flex items-center justify-center w-48 shrink-0">
        {ad.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ad.image} alt="" className="max-h-16 object-contain" />
        ) : (
          <div className="flex items-center gap-2 text-navy">
            <GraduationCap className="w-9 h-9" />
            <span className="font-black text-2xl tracking-tight">{ad.brand || 'Sponsor'}</span>
          </div>
        )}
      </div>
    </AdLink>
  )
}

/** Small card in the footer. */
function CompactAd({ ad }) {
  return (
    <AdLink href={ad.href} label={ad.title}
      className="group flex items-center gap-3 bg-white rounded-xl p-3.5 w-full max-w-[220px] hover:shadow-lg transition-shadow">
      <div className="flex-1">
        <SponsoredTag />
        <p className="mt-2 font-bold text-ink text-sm leading-tight">{ad.title}</p>
        <span className="mt-2 inline-flex items-center gap-1 border border-navy/30 text-navy text-[11px] font-semibold px-2 py-1 rounded-md">
          {ad.cta} <ArrowRight className="w-3 h-3" />
        </span>
      </div>
      {ad.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ad.image} alt="" className="w-12 h-12 object-contain" />
      ) : (
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 flex items-center justify-center shrink-0">
          <Briefcase className="w-6 h-6 text-white" />
        </div>
      )}
    </AdLink>
  )
}

const VARIANTS = { side: SideAd, banner: BannerAd, compact: CompactAd }

/** Renders one ad as given (used by the admin preview). */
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
