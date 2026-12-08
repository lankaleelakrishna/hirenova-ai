'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Menu, X, ArrowRight } from 'lucide-react'

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/#features', label: 'Features' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
  { href: '/#testimonials', label: 'Testimonials' },
]

// Hirenova monogram: an "H" whose left stem carries a detached square (the hidden "Hi"),
// joined by a crossbar rising at a 1:2 slope. Redrawn from the brand sheet as vector.
export function LogoMark({ light = false, className = 'h-9 w-auto' }) {
  const ink = light ? '#ffffff' : '#172C4C'
  return (
    <svg viewBox="0 0 226 246" className={className} role="img" aria-label="Hirenova">
      <rect x="0" y="0" width="62" height="61" rx="9" fill="#3B7BF5" />
      <rect x="0" y="82" width="62" height="164" rx="9" fill={ink} />
      <rect x="164" y="0" width="62" height="246" rx="9" fill={ink} />
      <polygon points="56,150 170,94 170,155 56,211" fill={ink} />
    </svg>
  )
}

export function Logo({ light = false }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <LogoMark light={light} className="h-8 w-auto" />
      <span className={`font-extrabold text-xl tracking-tight ${light ? 'text-white' : 'text-ink'}`}>
        HireNova <span className={light ? 'font-medium text-white' : 'text-navy'}>AI</span>
      </span>
    </Link>
  )
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10)
    handleScroll()
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="fixed top-0 left-0 right-0 z-50">
      <nav className={`transition-all duration-200 ${
        scrolled || mobileOpen
          ? 'bg-white/95 backdrop-blur-md shadow-sm border-b border-blue-100'
          : 'bg-transparent'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between">
          <Logo />

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-8">
            {LINKS.map(l => (
              <a key={l.label} href={l.href} className="text-sm font-medium text-slate-700 hover:text-navy transition-colors">
                {l.label}
              </a>
            ))}
          </div>

          <Link href="/scan" className="hidden md:inline-flex items-center gap-2 bg-navy hover:bg-navy-dark text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-all hover:shadow-lg hover:shadow-blue-900/25">
            Check ATS Score <ArrowRight className="w-4 h-4" />
          </Link>

          {/* Mobile toggle */}
          <button
            className="md:hidden p-2 text-slate-700 hover:text-ink"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden bg-white border-t border-blue-100 px-4 py-4 flex flex-col gap-1">
            {LINKS.map(l => (
              <a key={l.label} href={l.href} onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-slate-700 py-2.5">{l.label}</a>
            ))}
            <Link href="/scan" onClick={() => setMobileOpen(false)}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-dark text-white text-sm font-semibold px-5 py-3 rounded-full">
              Check ATS Score <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </nav>
    </div>
  )
}
