import Link from 'next/link'
import { Mail, MessageCircle, ShieldCheck, Linkedin, Twitter, Youtube, Instagram } from 'lucide-react'
import { Logo } from '@/components/Navbar'
import AdSlot from '@/components/AdSlot'

// Add your profile URLs here. An icon only appears once its URL is filled in.
const SOCIAL = [
  { icon: Linkedin, label: 'LinkedIn', href: '' },
  { icon: Twitter, label: 'X (Twitter)', href: '' },
  { icon: Youtube, label: 'YouTube', href: '' },
  { icon: Instagram, label: 'Instagram', href: '' },
]

const CONTACT = [
  { icon: Mail, label: 'Email us', href: 'mailto:support@gethirenova.com' },
  { icon: MessageCircle, label: 'WhatsApp', href: 'https://wa.me/916301408578' },
]

const linkCls = 'text-sm text-slate-300 hover:text-white transition-colors'

export default function Footer() {
  const icons = [...SOCIAL.filter(s => s.href), ...CONTACT]

  return (
    <footer className="bg-footer-bg text-white pt-14 pb-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          {/* Brand */}
          <div className="max-w-xs">
            <Logo light />
            <p className="text-slate-400 text-sm mt-3">Scan. Improve. Get Hired.</p>
            <p className="text-slate-500 text-xs mt-4 leading-relaxed flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" /> Interview Calls or Money Back Guarantee
            </p>
          </div>

          <div>
            <p className="text-white text-sm font-semibold mb-4">Product</p>
            <div className="flex flex-col gap-2.5">
              <a href="/#features" className={linkCls}>Features</a>
              <a href="/#pricing" className={linkCls}>Pricing</a>
              <a href="/#faq" className={linkCls}>FAQ</a>
              <Link href="/scan" className={linkCls}>Get Started</Link>
            </div>
          </div>

          <div>
            <p className="text-white text-sm font-semibold mb-4">Support</p>
            <div className="flex flex-col gap-2.5">
              <Link href="/contact" className={linkCls}>Contact Us</Link>
              <Link href="/privacy" className={linkCls}>Privacy Policy</Link>
              <Link href="/terms" className={linkCls}>Terms of Service</Link>
              <Link href="/refund-policy" className={linkCls}>Refund Policy</Link>
            </div>
          </div>

          <div>
            <p className="text-white text-sm font-semibold mb-4">Follow Us</p>
            <div className="flex items-center gap-3">
              {icons.map(({ icon: Icon, label, href }) => (
                <a key={label} href={href} aria-label={label}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
            <a href="mailto:support@gethirenova.com" className="block mt-4 text-xs text-slate-400 hover:text-white">
              support@gethirenova.com
            </a>
          </div>

          <AdSlot placement="footer" variant="compact" />
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <p>&copy; {new Date().getFullYear()} HireNova AI. All rights reserved.</p>
            <span className="hidden sm:inline text-slate-700">&bull;</span>
            <p>GSTIN: 36AAICK1215C1Z2</p>
          </div>
          <p>Made in Hyderabad 🇮🇳</p>
        </div>
      </div>
    </footer>
  )
}
