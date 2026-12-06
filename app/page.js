'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  CheckCircle2, Star, ArrowRight, Sparkles, Target, Search, LayoutTemplate,
  FileDown, ShieldCheck, PlayCircle, CloudUpload, BarChart3, Download,
  Plus, Minus, Rocket, Quote, Shield,
} from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import AdSlot from '@/components/AdSlot'
import { PRICE_INR, ORIGINAL_PRICE_INR } from '@/lib/config'
import { TEMPLATES } from '@/lib/templates'

// ─── Data ────────────────────────────────────────────────────────────────────

const FEATURES = [
  { icon: Target, title: 'Free ATS Scan', desc: 'Instant score out of 100' },
  { icon: Search, title: 'Keyword Check', desc: 'Find missing keywords' },
  { icon: LayoutTemplate, title: 'ATS-Friendly Format', desc: 'Clean single-column layout' },
  { icon: FileDown, title: 'LaTeX & Word', desc: 'Edit in Overleaf, download instantly' },
  { icon: ShieldCheck, title: 'Privacy First', desc: 'Processed in your browser' },
]

const STEPS = [
  { icon: CloudUpload, title: 'Upload Resume', desc: 'Upload a PDF, Word, LaTeX or TXT file, or paste the text.' },
  { icon: BarChart3, title: 'Get Your ATS Score', desc: 'See a detailed analysis & improvement tips — free.' },
  { icon: Download, title: 'Pay & Download', desc: `Get your ATS-friendly LaTeX resume for just ₹${PRICE_INR}.` },
]

const TESTIMONIALS = [
  {
    name: 'Aditya Kumar',
    role: 'B.Tech CSE Fresher, Hyderabad',
    company: 'Now at Infosys',
    text: 'I applied to 40+ companies with my old resume and got ZERO calls. After HireNova AI rewrote it, I got shortlisted at Infosys and Wipro within 2 weeks. Worth every rupee!',
    avatar: 'AK',
    color: 'from-blue-500 to-navy',
  },
  {
    name: 'Priya Mehta',
    role: 'MBA HR Graduate, Delhi',
    company: 'Now at Deloitte',
    text: 'From 0 callbacks to 8 interview calls in 1 week. The AI understood exactly what recruiters want to see. My resume was completely transformed. 100% recommend to every fresher!',
    avatar: 'PM',
    color: 'from-pink-400 to-rose-600',
  },
  {
    name: 'Kiran Rao',
    role: 'BCA Fresher, Bengaluru',
    company: 'Now at a Tech Startup',
    text: 'The money-back guarantee gave me confidence to try it. Within 10 days of applying with my new resume, I got a job offer from a startup!',
    avatar: 'KR',
    color: 'from-emerald-400 to-teal-600',
  },
]

const FAQ_ITEMS = [
  {
    q: 'Is the ATS score really free?',
    a: 'Yes. Upload your resume and get your ATS score, strengths, weaknesses and recommendations for free. You only pay if you want us to convert it into an ATS-friendly resume.',
  },
  {
    q: 'How does the ATS score work?',
    a: 'ATS (Applicant Tracking System) software filters resumes before a human sees them. We check your resume the same way: sections, formatting, keywords for your target role, bullet points and measurable results, then score it out of 100.',
  },
  {
    q: 'How do I receive my ATS-friendly resume?',
    a: 'Right after your payment succeeds, your ATS-friendly resume downloads automatically as a LaTeX (.tex) file. One click opens it in Overleaf, which turns it into a PDF; you can also download a Word version, and switch between all templates on the same page.',
  },
  {
    q: 'Which file types can I upload?',
    a: 'PDF, Word (.docx), LaTeX (.tex) and plain text (.txt). If your PDF is a scanned image, use the "Paste Text" option instead.',
  },
  {
    q: 'Is my data safe?',
    a: 'Your resume is read, scored and converted inside your own browser and is not stored on our servers. Only if you choose “Improve with AI” is its text sent to Google Gemini to rewrite it, and it is not stored. Payments are handled securely by Razorpay.',
  },
]

// ─── Small pieces ────────────────────────────────────────────────────────────

function Stars({ className = 'w-4 h-4' }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`${className} fill-amber-400 text-amber-400`} />
      ))}
    </div>
  )
}

function Avatar({ t, size = 'w-12 h-12 text-sm' }) {
  return (
    <div className={`${size} rounded-full bg-gradient-to-br ${t.color} ring-2 ring-white flex items-center justify-center text-white font-bold shrink-0`}>
      {t.avatar}
    </div>
  )
}

const card = 'bg-white/90 backdrop-blur border border-white shadow-lg shadow-blue-900/5 rounded-2xl'

/** Decorative ATS score preview for the hero. */
function ScorePreview() {
  const score = 92
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <div className="relative w-full max-w-[340px] mx-auto">
      {/* resume sheet behind the card */}
      <div className="absolute -right-2 top-10 w-40 h-56 bg-white rounded-xl shadow-lg border border-blue-50 rotate-6 p-3 hidden sm:block">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-200 to-orange-300" />
          <div className="flex-1 space-y-1">
            <div className="h-1.5 bg-slate-200 rounded" />
            <div className="h-1.5 w-2/3 bg-slate-200 rounded" />
          </div>
        </div>
        {[100, 80, 90, 60, 85, 70, 95, 50].map((w, i) => (
          <div key={i} className={`h-1.5 rounded mb-2 ${i % 3 === 0 ? 'bg-blue-300' : 'bg-slate-200'}`} style={{ width: `${w}%` }} />
        ))}
      </div>

      <div className={`${card} relative p-5 w-[230px] sm:w-[250px]`}>
        <p className="font-bold text-ink text-sm">Your ATS Score</p>
        <div className="relative w-36 h-36 mx-auto my-3">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
            <circle cx="60" cy="60" r={r} fill="none" stroke="#e0ecff" strokeWidth="9" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="url(#scoreGrad)" strokeWidth="9" strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
            <defs>
              <linearGradient id="scoreGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0b3fa8" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-ink"><span className="text-4xl font-black">{score}</span><span className="text-sm font-semibold">/100</span></p>
            <span className="mt-1 text-[11px] font-bold text-navy bg-blue-100 px-2.5 py-0.5 rounded-full">Excellent!</span>
          </div>
        </div>
        <ul className="space-y-2.5 text-xs">
          {[
            ['Skills Match', '95%'],
            ['Keywords Found', '18/20'],
            ['Format', 'Perfect'],
          ].map(([k, v]) => (
            <li key={k} className="flex items-center gap-2 text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-navy shrink-0" />
              <span className="flex-1">{k}</span>
              <span className={v === 'Perfect' ? 'text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold' : 'font-semibold text-ink'}>{v}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState(0)

  return (
    <main className="relative min-h-screen bg-[#eef4ff] overflow-hidden">
      {/* soft cloud background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/3 w-[700px] h-[500px] bg-white/80 rounded-full blur-3xl" />
        <div className="absolute top-40 -right-40 w-[600px] h-[600px] bg-blue-200/40 rounded-full blur-3xl" />
        <div className="absolute top-[1400px] -left-40 w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-3xl" />
        <div className="absolute top-[2100px] right-0 w-[600px] h-[400px] bg-white/70 rounded-full blur-3xl" />
      </div>

      <Navbar />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">

        {/* ── Hero ──────────────────────────────────────────────────────── */}
        <section className="pt-28 lg:pt-36 pb-16 lg:pb-20 grid gap-10 lg:grid-cols-[1.25fr_1fr_200px] xl:grid-cols-[1.2fr_1fr_300px] items-center">
          <div>
            <span className="inline-flex items-center gap-2 bg-blue-100/80 text-ink text-sm font-semibold px-4 py-1.5 rounded-full">
              <Sparkles className="w-4 h-4 text-navy" /> AI-Powered Resume Analysis
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-[3.4rem] font-black text-ink leading-[1.1] tracking-tight">
              Get Job-Ready Resume in Minutes with{' '}
              <span className="text-navy">AI</span>
            </h1>
            <p className="mt-5 font-bold text-ink text-lg">ATS-Optimized Resume That Gets You Interview Calls.</p>
            <p className="mt-2 text-slate-600 max-w-lg">
              Check your ATS score free, find missing keywords &amp; download an ATS-friendly LaTeX resume for just{' '}
              <strong className="text-navy">₹{PRICE_INR}</strong>!
            </p>
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <Link href="/scan" className="group inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-dark text-white font-semibold px-7 py-3.5 rounded-full shadow-lg shadow-blue-900/25 transition-all hover:-translate-y-0.5">
                <CloudUpload className="w-5 h-5" /> Upload Resume
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <a href="#how-it-works" className="inline-flex items-center justify-center gap-2 bg-white hover:bg-blue-50 text-ink font-semibold px-7 py-3.5 rounded-full shadow-sm transition-colors">
                <PlayCircle className="w-5 h-5 text-navy" /> See How It Works
              </a>
            </div>
          </div>

          <ScorePreview />

          <AdSlot placement="hero-side" variant="side" className="hidden lg:block self-stretch" />
        </section>

        {/* ── Features ─────────────────────────────────────────────────── */}
        <section id="features" className="scroll-mt-24 border-t border-blue-200/60 py-16 lg:py-20 grid gap-8 lg:grid-cols-[220px_1fr] items-center">
          <div>
            <h2 className="text-2xl font-extrabold text-ink leading-tight">Powerful Features For Your Career:</h2>
            <a href="#how-it-works" className="mt-3 inline-flex items-center gap-1.5 text-navy font-semibold text-sm hover:gap-2.5 transition-all">
              Explore All Features <ArrowRight className="w-4 h-4" />
            </a>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
            {FEATURES.map(f => (
              <div key={f.title} className={`${card} p-4 text-center hover:-translate-y-1 transition-transform`}>
                <div className="w-14 h-14 mx-auto rounded-full bg-blue-50 flex items-center justify-center mb-3">
                  <f.icon className="w-7 h-7 text-navy" />
                </div>
                <p className="font-semibold text-ink text-sm">{f.title}</p>
                <p className="text-xs text-slate-500 mt-1">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── How it works + social proof ──────────────────────────────── */}
        <section id="how-it-works" className="scroll-mt-24 border-t border-blue-200/60 py-16 lg:py-20 grid gap-10 lg:grid-cols-[1fr_300px] items-center">
          <div>
            <div className="text-center mb-10">
              <h2 className="text-3xl font-extrabold text-ink">3 Steps to More Interviews</h2>
              <p className="text-slate-600 mt-1">Free score in seconds. Download after payment.</p>
            </div>
            <div className="grid sm:grid-cols-3 gap-6">
              {STEPS.map((s, i) => (
                <div key={s.title} className={`${card} relative p-6 text-center`}>
                  {i < STEPS.length - 1 && (
                    <ArrowRight className="hidden sm:block absolute top-12 -right-4 w-5 h-5 text-blue-400 z-10" />
                  )}
                  <span className="absolute top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-navy text-white text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <s.icon className="w-10 h-10 text-navy mx-auto mt-6 mb-4" />
                  <h3 className="font-bold text-navy">{s.title}</h3>
                  <p className="text-sm text-slate-600 mt-2">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className={`${card} p-6 text-center`}>
            <p className="font-extrabold text-ink text-lg">Join 1000+ Happy Users</p>
            <div className="flex items-center justify-center gap-2 mt-2">
              <Stars /> <span className="text-sm font-semibold text-slate-700">4.8/5</span>
            </div>
            <div className="flex justify-center -space-x-3 my-5">
              {TESTIMONIALS.map(x => <Avatar key={x.name} t={x} size="w-14 h-14 text-sm" />)}
            </div>
            <p className="text-slate-700 text-sm">“From 0 callbacks to 8 interview calls in 1 week.”</p>
            <p className="text-xs text-slate-500 mt-2">— Priya M., MBA HR Graduate</p>
          </div>
        </section>

        {/* ── Sponsored banner ─────────────────────────────────────────── */}
        <AdSlot placement="home-banner" variant="banner" className="block py-10 lg:py-14" />

        {/* ── Pricing ──────────────────────────────────────────────────── */}
        <section id="pricing" className="scroll-mt-24 border-t border-blue-200/60 py-16 lg:py-24">
          <div className="text-center mb-10">
            <p className="font-semibold text-ink">Choose Your Plan</p>
            <h2 className="text-3xl sm:text-4xl font-black text-ink mt-1">Simple, Honest Pricing</h2>
            <p className="text-slate-600 mt-2">Free to get started. Pay once — no subscription, no hidden fees.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto items-center">
            <div className={`${card} p-7`}>
              <h3 className="text-4xl font-black text-ink">Free</h3>
              <p className="text-sm text-slate-500 mt-1">ATS score · no signup needed</p>
              <ul className="mt-5 space-y-3">
                {['ATS score out of 100', 'Score breakdown by category', 'Strengths & weaknesses', 'Missing keywords for your role', 'Step-by-step recommendations'].map(f => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />{f}
                  </li>
                ))}
              </ul>
              <Link href="/scan" className="mt-7 w-full inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-dark text-white font-semibold py-3 rounded-full transition-colors">
                Scan My Resume <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="relative bg-gradient-to-br from-navy to-[#0a2a78] rounded-2xl p-7 shadow-2xl shadow-blue-900/30 md:scale-105">
              <span className="absolute -top-3 left-6 inline-flex items-center gap-1 bg-amber-300 text-amber-950 text-xs font-bold px-3 py-1 rounded-full">
                Most Popular <Star className="w-3 h-3 fill-amber-950" />
              </span>
              <h3 className="font-bold text-white text-xl">ATS-Friendly Resume</h3>
              <div className="flex items-end gap-2 mt-2">
                <span className="text-5xl font-black text-white">₹{PRICE_INR}</span>
                <span className="text-white/50 line-through mb-1.5">₹{ORIGINAL_PRICE_INR}</span>
              </div>
              <p className="text-white/70 text-xs mt-1">One-time payment</p>
              <ul className="mt-5 space-y-3">
                {['Everything in the free scan', `${TEMPLATES.length} LaTeX resume templates to choose from`, 'Clean single-column ATS layout', 'Stronger, cleaned-up bullet points', 'Instant LaTeX + Word download, one-click Overleaf'].map(f => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-white/95">
                    <CheckCircle2 className="w-4 h-4 text-sky-300 mt-0.5 shrink-0" />{f}
                  </li>
                ))}
              </ul>
              <Link href="/scan" className="mt-7 w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-blue-50 text-navy font-semibold py-3 rounded-full transition-colors">
                Get Premium Now <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <p className="mt-10 text-center text-slate-600 text-sm flex items-center justify-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            <strong className="text-ink">Interview Calls or 100% Money Back Guarantee</strong> — 30-day refund policy
          </p>
        </section>

        {/* ── Testimonials ─────────────────────────────────────────────── */}
        <section id="testimonials" className="scroll-mt-24 border-t border-blue-200/60 py-16 lg:py-20">
          <div className="text-center mb-12">
            <p className="font-semibold text-navy">Testimonials</p>
            <h2 className="text-3xl sm:text-4xl font-black text-ink mt-1">What Our Users Say</h2>
            <p className="text-slate-600 mt-2">Real stories. Real success.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className={`${card} p-6 flex flex-col hover:-translate-y-1 transition-transform`}>
                <div className="flex items-center justify-between">
                  <Quote className="w-8 h-8 text-navy fill-navy" />
                  <Stars className="w-3.5 h-3.5" />
                </div>
                <p className="mt-4 text-slate-700 leading-relaxed flex-1">“{t.text}”</p>
                <div className="flex items-center gap-3 mt-6 pt-5 border-t border-slate-100">
                  <Avatar t={t} size="w-11 h-11 text-xs" />
                  <div>
                    <p className="font-bold text-ink text-sm">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.role}</p>
                    <p className="text-xs font-semibold text-emerald-600 mt-0.5">{t.company}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────────────── */}
        <section id="faq" className="scroll-mt-24 border-t border-blue-200/60 py-16 lg:py-20">
          <div className="text-center mb-12">
            <p className="font-semibold text-navy">FAQ</p>
            <h2 className="text-3xl sm:text-4xl font-black text-ink mt-1">Frequently Asked Questions</h2>
            <p className="text-slate-600 mt-2">Everything you need to know before you start.</p>
          </div>
          <div className="max-w-3xl mx-auto flex flex-col gap-3">
            {FAQ_ITEMS.map((item, i) => (
              <div key={item.q} className={`${card} overflow-hidden ${openFaq === i ? 'ring-1 ring-blue-200' : ''}`}>
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-ink hover:text-navy"
                  aria-expanded={openFaq === i}
                >
                  {item.q}
                  <span className="w-7 h-7 rounded-full bg-blue-50 text-navy flex items-center justify-center shrink-0">
                    {openFaq === i ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </span>
                </button>
                {openFaq === i && <p className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* ── Final CTA ────────────────────────────────────────────────── */}
        <section className="pt-16 lg:pt-20 pb-20 lg:pb-28">
          <div className="flex flex-col md:flex-row items-center gap-6 bg-gradient-to-r from-blue-100 via-white to-blue-100 border border-white rounded-2xl px-6 sm:px-10 py-7 shadow-sm text-center md:text-left">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-navy flex items-center justify-center shadow-lg shadow-blue-900/20 shrink-0 -rotate-12">
              <Rocket className="w-8 h-8 text-white" />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-extrabold text-ink">Your Dream Job is One Resume Away.</h2>
              <p className="text-slate-600 mt-1">Join 1000+ job seekers and get noticed with HireNova AI.</p>
            </div>
            <Link href="/scan" className="inline-flex items-center gap-2 bg-navy hover:bg-navy-dark text-white font-semibold px-7 py-3.5 rounded-full shadow-lg shadow-blue-900/25 transition-all hover:-translate-y-0.5 shrink-0">
              Check My ATS Score <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </main>
  )
}
