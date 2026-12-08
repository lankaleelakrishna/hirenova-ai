'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import {
  Upload, Sparkles, CheckCircle2, XCircle, Zap, Gauge, FileText, Loader2, Lightbulb, Target,
  Lock, Download, ShieldCheck, CreditCard, RotateCcw, PartyPopper, LayoutTemplate, Briefcase, Info, PenLine, ExternalLink, Code2, Copy,
  WandSparkles, TrendingUp, ArrowRight,
} from 'lucide-react'
import { toast } from 'sonner'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { extractResumeText, validateResumeFile, ACCEPT_ATTR } from '@/lib/extractText'
import { analyzeResume } from '@/lib/ats'
import { analyzeJobDescription, matchResumeToJob, statusText } from '@/lib/jobMatch'
import { buildAtsResume } from '@/lib/atsResume'
import { downloadAtsLatex, openInOverleaf, generateAtsLatex } from '@/lib/atsLatex'
import { getTemplate, TEMPLATES, DEFAULT_TEMPLATE } from '@/lib/templates'
import { downloadAtsDocx } from '@/lib/atsDocx'
import TemplatePicker from '@/components/TemplatePicker'
import { payWithRazorpay, checkEntitlement, recoverPayment } from '@/lib/payment'
import { PRICE_INR, ORIGINAL_PRICE_INR, RAZORPAY_KEY_ID, ALLOW_DEMO_PAYMENT } from '@/lib/config'

const PAID_KEY = 'hirenova_paid_resume'
const MIN_JD_CHARS = 50

// First half of the resume (by non-empty lines) for the unpaid preview.
function previewHalf(text = '') {
  const lines = text.split('\n')
  const filled = lines.filter((l) => l.trim()).length
  let seen = 0
  const keep = []
  for (const l of lines) {
    if (l.trim() && ++seen > Math.ceil(filled / 2)) break
    keep.push(l)
  }
  return keep.join('\n').trimEnd()
}

const BREAKDOWN_LABELS = {
  contact: ['Contact info', 10],
  sections: ['Section headings', 25],
  length: ['Length', 10],
  bullets: ['Bullet points', 10],
  action_verbs: ['Action verbs', 15],
  metrics: ['Measurable results', 15],
  keywords: ['Recognised skills', 15],
}

const STATUS_STYLE = {
  matched: 'bg-green-50 text-green-700 border-green-200',
  partially_matched: 'bg-amber-50 text-amber-700 border-amber-200',
  not_demonstrated: 'bg-slate-50 text-slate-600 border-slate-200',
  insufficient_evidence: 'bg-slate-50 text-slate-500 border-slate-200',
  not_applicable: 'bg-slate-50 text-slate-400 border-slate-100',
}

export default function ScanPage() {
  const fileInputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [pastedText, setPastedText] = useState('')
  const [jobRole, setJobRole] = useState('')
  const [activeTab, setActiveTab] = useState('upload') // upload | paste
  const [scanning, setScanning] = useState(false)
  const [resumeText, setResumeText] = useState('')
  const [result, setResult] = useState(null)

  const [jobDescription, setJobDescription] = useState('')
  const [jobMatch, setJobMatch] = useState(null)

  const [paying, setPaying] = useState(false)
  const [paymentId, setPaymentId] = useState('')
  const [entitlement, setEntitlement] = useState('') // server-signed proof of a verified payment
  const [downloading, setDownloading] = useState(false)
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE)
  const [accepted, setAccepted] = useState([]) // ids of wording suggestions the user approved
  const [dragging, setDragging] = useState(false)

  // Optional AI improvement (Google Gemini, via /api/ai/improve). The improved
  // text is checked against the original on the server so no facts are added.
  const [aiText, setAiText] = useState('')
  const [aiStats, setAiStats] = useState(null)
  const [improving, setImproving] = useState(false)
  const [useAi, setUseAi] = useState(true)
  // The version that is previewed, paid for and downloaded.
  const activeText = useAi && aiText ? aiText : resumeText
  const aiResult = useMemo(() => (aiText ? analyzeResume(aiText, jobRole) : null), [aiText, jobRole])

  // The person's resume in ATS form, used for the template previews.
  const draft = useMemo(() => {
    if (!activeText) return null
    try { return buildAtsResume(activeText, jobRole, { acceptedSuggestions: accepted }) } catch { return null }
  }, [activeText, jobRole, accepted])

  // The LaTeX source of the chosen template (shown after payment).
  const latex = useMemo(() => {
    if (!draft || !paymentId) return null
    try { return generateAtsLatex(draft, template) } catch { return null }
  }, [draft, template, paymentId])

  const saveSession = (patch) => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PAID_KEY) || 'null') || {}
      sessionStorage.setItem(PAID_KEY, JSON.stringify({ ...saved, ...patch }))
    } catch {}
  }

  // Restore a paid resume after a page refresh (same browser tab session).
  // Access is restored only after the server confirms the payment.
  useEffect(() => {
    let saved
    try { saved = JSON.parse(sessionStorage.getItem(PAID_KEY) || 'null') } catch {}
    if (!saved?.text || !saved?.paymentId) return
    const restore = (pid, token) => {
      setResumeText(saved.text)
      setJobRole(saved.jobRole || '')
      setJobDescription(saved.jobDescription || '')
      setPaymentId(pid)
      setEntitlement(token || '')
      // Ids from before the LaTeX catalogue fall back to the default template.
      if (saved.template) setTemplate(getTemplate(saved.template).id)
      if (Array.isArray(saved.accepted)) setAccepted(saved.accepted)
      setResult(analyzeResume(saved.text, saved.jobRole || ''))
      if ((saved.jobDescription || '').trim().length >= MIN_JD_CHARS) setJobMatch(matchResumeToJob(saved.text, analyzeJobDescription(saved.jobDescription)))
      saveSession({ paymentId: pid, token: token || null })
    }
    ;(async () => {
      if (ALLOW_DEMO_PAYMENT && saved.paymentId.startsWith('demo_')) return restore(saved.paymentId, null)
      if (saved.token) {
        const r = await checkEntitlement(saved.token)
        if (r.valid) return restore(r.paymentId, saved.token)
      }
      // Payments made before server verification existed: confirm with Razorpay via our server.
      try {
        const r = await recoverPayment(saved.paymentId)
        return restore(r.paymentId, r.token)
      } catch {
        try { sessionStorage.removeItem(PAID_KEY) } catch {}
      }
    })()
  }, [])

  const handleFile = async (f) => {
    if (!f) return
    try {
      const check = await validateResumeFile(f)
      if (!check.ok) return toast.error(check.error)
      setFile(f)
    } catch {
      toast.error('We could not open this file. Please try again or choose another file.')
    }
  }

  const onFileInput = (e) => {
    const f = e.target.files?.[0]
    // Clear the input so choosing the same file again (e.g. after fixing it) still fires onChange.
    e.target.value = ''
    handleFile(f)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files?.[0]
    if (f) handleFile(f)
    else toast.error('Please drop a file (PDF, DOCX, TEX or TXT).')
  }

  const scan = async () => {
    if (activeTab === 'upload' && !file) return toast.error('Please upload your resume')
    if (activeTab === 'paste' && pastedText.trim().length < 80) return toast.error('Please paste at least 80 characters of your resume')

    setScanning(true)
    setResult(null)
    setJobMatch(null)
    setPaymentId('')
    setEntitlement('')
    setAccepted([])
    setAiText('')
    setAiStats(null)
    setUseAi(true)
    try { sessionStorage.removeItem(PAID_KEY) } catch {}
    try {
      let text = activeTab === 'paste' ? pastedText.trim() : await extractResumeText(file)
      if (!text || text.length < 80) {
        throw new Error('We could not read text from this file. If it is a scanned image, please use the "Paste Text" tab.')
      }
      const analysis = analyzeResume(text, jobRole)
      setResumeText(text)
      setResult(analysis)
      // Job Match is computed only when a job description is supplied.
      setJobMatch(jobDescription.trim().length >= MIN_JD_CHARS ? matchResumeToJob(text, analyzeJobDescription(jobDescription)) : null)
      setTimeout(() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth' }), 150)
      toast.success('Scan complete!')
    } catch (e) {
      toast.error(e.message || 'Something went wrong while reading your resume')
    } finally {
      setScanning(false)
    }
  }

  // format: 'tex' (LaTeX source, or a .zip with fonts for Telugu), 'overleaf' or 'docx'
  const download = async (format = 'tex', text = activeText, templateId = template, pid = paymentId) => {
    if (!pid) return toast.error('Please complete the payment first.')
    setDownloading(true)
    try {
      const opts = { acceptedSuggestions: accepted }
      const name = getTemplate(templateId).name
      if (format === 'docx') {
        await downloadAtsDocx(text, jobRole, templateId, opts)
        toast.success(`Your resume (${name}, Word) has been downloaded`)
      } else if (format === 'overleaf') {
        const out = await openInOverleaf(text, jobRole, templateId, opts)
        if (out.uploadZip) toast.success('Downloaded a .zip with your resume and its fonts. In Overleaf choose New Project → Upload Project and pick this .zip.', { duration: 10000 })
        else toast.success(`Opening Overleaf — click Recompile to get your PDF${out.engine === 'lualatex' ? ' (compiler: LuaLaTeX)' : ''}.`)
      } else {
        const out = await downloadAtsLatex(text, jobRole, templateId, opts)
        toast.success(out.bundle
          ? `Your resume (${name}) has been downloaded as a .zip: main.tex plus the fonts it needs. Compile with LuaLaTeX.`
          : `Your resume (${name}, LaTeX) has been downloaded. Compile with ${out.engine === 'lualatex' ? 'LuaLaTeX' : 'pdfLaTeX'}, or open it in Overleaf.`)
      }
    } catch (e) {
      toast.error(e.message || 'Could not create the file. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  const copyLatex = async () => {
    if (!latex) return
    try {
      await navigator.clipboard.writeText(latex.tex)
      toast.success('LaTeX source copied')
    } catch {
      toast.error('Could not copy — select the text and copy it manually.')
    }
  }

  // Called only after the server has verified the payment (or in local demo mode).
  const onPaymentSuccess = async ({ paymentId: id, token }) => {
    setPaymentId(id)
    setEntitlement(token || '')
    saveSession({ text: activeText, jobRole, jobDescription, paymentId: id, token: token || null, template, accepted })
    toast.success('Payment confirmed! Preparing your resume...')
    await download('tex', activeText, template, id)
  }

  const buy = async () => {
    if (!resumeText) return
    setPaying(true)
    try {
      if (ALLOW_DEMO_PAYMENT) {
        // Local development only — no Razorpay key configured.
        await new Promise((r) => setTimeout(r, 800))
        await onPaymentSuccess({ paymentId: 'demo_' + Date.now(), token: null })
        return
      }
      const verified = await payWithRazorpay({
        name: draft?.name || '',
        email: draft?.contact.find((c) => c.includes('@')) || '',
        description: 'ATS-friendly resume (LaTeX + Word)',
        onFailedAttempt: (msg) => toast.error(msg),
      })
      await onPaymentSuccess(verified)
    } catch (e) {
      if (e.message === 'Payment cancelled') toast('Payment cancelled — you have not been charged.')
      else toast.error(e.message || 'Payment failed')
    } finally {
      setPaying(false)
    }
  }

  const reset = () => {
    setFile(null)
    setPastedText('')
    setResult(null)
    setJobMatch(null)
    setResumeText('')
    setPaymentId('')
    setEntitlement('')
    setAccepted([])
    setAiText('')
    setAiStats(null)
    setUseAi(true)
    try { sessionStorage.removeItem(PAID_KEY) } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const improveWithAi = async () => {
    if (!resumeText || improving) return
    setImproving(true)
    try {
      const res = await fetch('/api/ai/improve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: resumeText, jobRole, jobDescription }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.text) throw new Error(data.error || 'AI improvement failed. Please try again.')
      const before = result?.ats_score ?? analyzeResume(resumeText, jobRole).ats_score
      const after = analyzeResume(data.text, jobRole).ats_score
      setAiText(data.text)
      setAiStats(data.stats || null)
      setAccepted([])
      setUseAi(after > before)
      if (after > before) toast.success(`AI improved your ATS score: ${before} → ${after}`)
      else toast('AI could not raise the score this time, so your original version is kept.')
      setTimeout(() => document.getElementById('ai-boost')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
    } catch (e) {
      toast.error(e.message || 'AI improvement failed. Please try again.')
    } finally {
      setImproving(false)
    }
  }

  const toggleSuggestion = (id) => {
    const next = accepted.includes(id) ? accepted.filter((x) => x !== id) : [...accepted, id]
    setAccepted(next)
    if (paymentId) saveSession({ accepted: next })
  }

  const scoreColor = (s) => (s >= 80 ? 'text-green-500' : s >= 65 ? 'text-amber-500' : s >= 45 ? 'text-orange-500' : 'text-red-500')
  const scoreRing = (s) => (s >= 80 ? 'from-green-400 to-emerald-500' : s >= 65 ? 'from-amber-400 to-yellow-500' : s >= 45 ? 'from-orange-400 to-red-400' : 'from-red-500 to-rose-600')
  const scoreBg = (s) => (s >= 80 ? 'bg-green-50 border-green-200' : s >= 65 ? 'bg-amber-50 border-amber-200' : s >= 45 ? 'bg-orange-50 border-orange-200' : 'bg-red-50 border-red-200')

  return (
    <main className="bg-[#eef4ff] min-h-screen">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-10 text-center px-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-blue-100 to-blue-100 border border-blue-200 rounded-full text-xs font-semibold text-blue-900 mb-5">
          <Sparkles className="w-3.5 h-3.5" />
          Free ATS score · No signup · Instant results
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-slate-900 mb-4 leading-tight">
          Is your resume <span className="bg-gradient-to-r from-blue-500 to-navy bg-clip-text text-transparent">ATS-ready?</span>
        </h1>
        <p className="text-slate-600 text-base md:text-lg max-w-2xl mx-auto">
          Upload your resume to get your <strong>ATS score for free</strong>. Want it fixed? Convert it into an ATS-friendly resume and download it instantly for just <strong>₹{PRICE_INR}</strong>.
        </p>
      </section>

      {/* Scanner */}
      {!result && (
        <section className="max-w-3xl mx-auto px-4 pb-16">
          <div className="bg-white border border-slate-200 rounded-3xl shadow-xl shadow-blue-500/5 p-6 md:p-8">
            <div className="flex gap-2 bg-slate-100 p-1 rounded-xl mb-6">
              <button
                onClick={() => setActiveTab('upload')}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'upload' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <Upload className="w-4 h-4 inline mr-1.5 -mt-0.5" /> Upload File
              </button>
              <button
                onClick={() => setActiveTab('paste')}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'paste' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <FileText className="w-4 h-4 inline mr-1.5 -mt-0.5" /> Paste Text
              </button>
            </div>

            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Target role <span className="text-slate-400 font-normal">(optional, for keyword suggestions)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Full Stack Developer, Data Analyst, HR Executive"
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 mb-5"
            />

            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Job description <span className="text-slate-400 font-normal">(optional — paste it to get a separate Job Match score)</span>
            </label>
            <textarea
              placeholder="Paste the job description here: requirements, responsibilities, experience…"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={4}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm leading-relaxed focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 mb-5"
            />

            {activeTab === 'upload' && (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Upload your resume"
                  onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (!dragging) setDragging(true) }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click() } }}
                  className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                    dragging ? 'border-blue-500 bg-blue-50' : file ? 'border-green-400 bg-green-50' : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50/40'}`}
                >
                  {file ? (
                    <>
                      <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
                      <p className="font-semibold text-slate-900 break-all">{file.name}</p>
                      <p className="text-xs text-slate-500 mt-1">{(file.size / 1024).toFixed(1)} KB · Click to change</p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                      <p className="font-semibold text-slate-900">{dragging ? 'Drop it here' : 'Drop your resume here, or click to browse'}</p>
                      <p className="text-xs text-slate-500 mt-1">PDF, Word (.docx), LaTeX (.tex) or TXT · Max 10 MB</p>
                    </>
                  )}
                </div>
                {/* Outside the drop zone so its click does not bubble back into the zone's onClick. */}
                <input ref={fileInputRef} type="file" accept={ACCEPT_ATTR} className="hidden" onChange={onFileInput} />
              </>
            )}

            {activeTab === 'paste' && (
              <textarea
                placeholder="Paste your resume text here... (minimum 80 characters)"
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                rows={10}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-mono leading-relaxed focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            )}

            <button
              onClick={scan}
              disabled={scanning}
              className="mt-6 w-full bg-gradient-to-r from-navy to-navy hover:from-navy-dark hover:to-navy-dark text-white font-bold py-4 rounded-full transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-blue-500/25"
            >
              {scanning ? <><Loader2 className="w-5 h-5 animate-spin" /> Scanning your resume...</> : <><Zap className="w-5 h-5" /> Get My ATS Score — Free</>}
            </button>

            <p className="text-center text-xs text-slate-400 mt-3 flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3" /> Your resume is scored in your browser. It is sent to Google Gemini only if you choose “Improve with AI”.
            </p>
          </div>
        </section>
      )}

      {/* Results */}
      {result && (
        <section id="result" className="max-w-4xl mx-auto px-4 pb-24">
          {/* Score */}
          <div className={`border-2 rounded-3xl p-6 md:p-8 mb-6 ${scoreBg(result.ats_score)}`}>
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className={`relative w-36 h-36 rounded-full bg-gradient-to-br ${scoreRing(result.ats_score)} flex items-center justify-center shrink-0`}>
                <div className="absolute inset-2 bg-white rounded-full flex flex-col items-center justify-center">
                  <div className={`text-5xl font-black ${scoreColor(result.ats_score)}`}>{result.ats_score}</div>
                  <div className="text-[10px] font-bold text-slate-500 tracking-widest">/ 100</div>
                </div>
              </div>
              <div className="flex-1 text-center md:text-left">
                <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase mb-1">ATS Compatibility Score</p>
                <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
                  <Gauge className={`w-6 h-6 ${scoreColor(result.ats_score)}`} />
                  <h2 className={`text-2xl md:text-3xl font-black ${scoreColor(result.ats_score)}`}>{result.score_label}</h2>
                </div>
                <p className="text-slate-700 text-sm md:text-base">{result.one_line_verdict}</p>
                <div className="flex flex-wrap gap-3 mt-3 justify-center md:justify-start">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/70 rounded-full text-xs font-semibold text-slate-700"><FileText className="w-3.5 h-3.5 text-navy" /> {result.readability.word_count} words</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/70 rounded-full text-xs font-semibold text-slate-700">{result.readability.bullets_used ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />} Bullets</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/70 rounded-full text-xs font-semibold text-slate-700">{result.readability.has_metrics ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />} Metrics</span>
                </div>
              </div>
            </div>

            {/* Breakdown */}
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-3 mt-6 pt-6 border-t border-black/5">
              {Object.entries(BREAKDOWN_LABELS).map(([k, [label, max]]) => {
                const v = Math.max(0, result.breakdown[k] || 0)
                const c = result.components?.find((x) => x.key === k)
                return (
                  <div key={k} title={c ? `${c.definition} ${c.calculation}` : undefined}>
                    <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                      <span>{label}</span><span>{v}/{max}</span>
                    </div>
                    <div className="h-2 bg-white rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-sky-400 to-navy rounded-full" style={{ width: `${(v / max) * 100}%` }} />
                    </div>
                    {c?.explanation && <p className="text-[11px] text-slate-500 mt-1 leading-snug">{c.explanation}{c.confidence === 'low' ? ' (low confidence)' : ''}</p>}
                  </div>
                )
              })}
            </div>
            <p className="text-[11px] text-slate-500 mt-5 flex gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-px" />
              This score shows how easily ATS software can read your resume. It does not predict whether you will be shortlisted or hired, and personal details (age, gender, religion, marital status, photo) are never used.
            </p>
          </div>

          {/* AI boost — optional; sends the resume to Google Gemini only when clicked */}
          {!paymentId && (
            <div id="ai-boost" className="scroll-mt-24 bg-white border-2 border-blue-200 rounded-3xl p-6 md:p-8 mb-6 shadow-sm">
              {!aiText ? (
                <>
                  <div className="flex flex-col md:flex-row md:items-center gap-5">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400 to-navy flex items-center justify-center shrink-0"><WandSparkles className="w-7 h-7 text-white" /></div>
                    <div className="flex-1">
                      <h3 className="text-xl font-black text-slate-900">Boost your ATS score with AI</h3>
                      <p className="text-sm text-slate-600 mt-1">
                        AI rewrites your resume with standard headings, clear bullet points that start with action verbs and a professional summary{jobDescription.trim().length >= MIN_JD_CHARS ? ', using the wording of the job description you pasted where your resume already shows it' : ''}. It uses only facts that are already in your resume.
                      </p>
                    </div>
                    <button onClick={improveWithAi} disabled={improving}
                      className="inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-dark text-white font-bold px-6 py-3.5 rounded-full shadow-lg shadow-blue-900/20 transition-colors disabled:opacity-70 shrink-0">
                      {improving ? <><Loader2 className="w-5 h-5 animate-spin" /> Improving… (about 20 s)</> : <><Sparkles className="w-5 h-5" /> Improve with AI — free</>}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-4 flex gap-1.5">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-px" />
                    When you click, the text of your resume{jobDescription.trim() ? ' and the job description' : ''} is sent to Google Gemini to rewrite it. HireNova does not store it.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-4">
                    <WandSparkles className="w-6 h-6 text-navy" />
                    <h3 className="text-xl font-black text-slate-900">Your AI-improved resume</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 mb-5">
                    <div className="text-center">
                      <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">Original</p>
                      <p className={`text-4xl font-black ${scoreColor(result.ats_score)}`}>{result.ats_score}</p>
                    </div>
                    <ArrowRight className="w-6 h-6 text-slate-400" />
                    <div className="text-center">
                      <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">AI-improved</p>
                      <p className={`text-4xl font-black ${scoreColor(aiResult.ats_score)}`}>{aiResult.ats_score}</p>
                    </div>
                    {aiResult.ats_score > result.ats_score && (
                      <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-800 text-sm font-bold px-3 py-1.5 rounded-full">
                        <TrendingUp className="w-4 h-4" /> +{aiResult.ats_score - result.ats_score} points
                      </span>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-x-8 gap-y-1.5 mb-5">
                    {Object.entries(BREAKDOWN_LABELS).map(([k, [label, max]]) => {
                      const a = Math.max(0, result.breakdown[k] || 0)
                      const b = Math.max(0, aiResult.breakdown[k] || 0)
                      return (
                        <div key={k} className="flex justify-between text-xs">
                          <span className="text-slate-600">{label}</span>
                          <span className={b > a ? 'font-bold text-green-700' : 'text-slate-500'}>{a} → {b} / {max}</span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 mb-4">
                    {[[true, 'Use the AI-improved version', `ATS score ${aiResult.ats_score}`], [false, 'Use my original version', `ATS score ${result.ats_score}`]].map(([val, title, sub]) => (
                      <label key={title} className={`flex gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-colors ${useAi === val ? 'border-navy bg-blue-50/60' : 'border-slate-200 hover:border-slate-300'}`}>
                        <input type="radio" name="resume-version" className="mt-1 accent-blue-700" checked={useAi === val} onChange={() => { setUseAi(val); setAccepted([]) }} />
                        <span>
                          <span className="block font-bold text-slate-900 text-sm">{title}</span>
                          <span className="block text-xs text-slate-500">{sub}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {aiStats && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3 mb-3 flex gap-2">
                      <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                      <span>
                        Checked against your original resume: {aiStats.bulletsRewritten} point{aiStats.bulletsRewritten === 1 ? '' : 's'} rewritten
                        {aiStats.bulletsReverted ? `, ${aiStats.bulletsReverted} kept in your own words because the AI changed a fact` : ''}
                        {aiStats.skillsDropped?.length ? `, skills not in your resume removed (${aiStats.skillsDropped.slice(0, 5).join(', ')})` : ''}
                        {aiStats.sectionsKeptOriginal?.length ? `, kept as you wrote it: ${aiStats.sectionsKeptOriginal.join(', ')}` : ''}.
                        {' '}Your name and contact details are never changed.
                      </span>
                    </p>
                  )}
                  <details className="mb-3">
                    <summary className="cursor-pointer text-sm font-semibold text-navy">Preview the improved resume text</summary>
                    {paymentId ? (
                      <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-xs leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800">{aiText}</pre>
                    ) : (
                      // Before payment only the first half is shown; the rest unlocks after paying.
                      <div className="mt-3 relative bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                        <pre className="whitespace-pre-wrap text-xs leading-relaxed p-4 pb-24 text-slate-800 select-none">{previewHalf(aiText)}</pre>
                        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent via-slate-50/90 to-slate-50 flex items-end justify-center pb-4">
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-navy bg-white border border-slate-200 rounded-full px-4 py-2 shadow-sm">
                            <Lock className="w-3.5 h-3.5" /> Pay ₹{PRICE_INR} to see and download your full resume
                          </p>
                        </div>
                      </div>
                    )}
                  </details>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11px] text-slate-500 flex gap-1.5"><Info className="w-3.5 h-3.5 shrink-0 mt-px" /> Review every line before you send it to employers.</p>
                    <button onClick={improveWithAi} disabled={improving} className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline disabled:opacity-60">
                      {improving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />} Improve again
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Job Match — only when a job description was supplied */}
          {jobMatch && (
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 mb-6">
              <div className="flex flex-col md:flex-row md:items-center gap-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-navy flex items-center justify-center"><Briefcase className="w-6 h-6 text-white" /></div>
                  <div>
                    <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">Job Match Score</p>
                    <p className="text-sm text-slate-600">{jobMatch.job.title ? `For “${jobMatch.job.title}”` : 'For the job description you pasted'}</p>
                  </div>
                </div>
                <div className="md:ml-auto text-left md:text-right">
                  {jobMatch.score == null
                    ? <p className="text-sm font-semibold text-slate-600">Not enough requirements found in the job description to score.</p>
                    : <p className={`text-4xl font-black ${scoreColor(jobMatch.score)}`}>{jobMatch.score}<span className="text-base text-slate-400 font-bold"> / 100</span></p>}
                  <p className="text-[11px] text-slate-500">Based on {jobMatch.coverage}% of the scoring weight{jobMatch.provisional ? ' — provisional' : ''}</p>
                </div>
              </div>
              <div className="space-y-4">
                {jobMatch.components.filter((c) => c.status !== 'not_applicable').map((c) => (
                  <div key={c.key} className="border border-slate-100 rounded-2xl p-4">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h4 className="font-bold text-slate-900 text-sm">{c.label}</h4>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLE[c.status]}`}>{statusText(c.status)}</span>
                      <span className="text-[11px] text-slate-400 ml-auto">weight {c.weight}</span>
                    </div>
                    <p className="text-xs text-slate-600 mb-2">{c.explanation}</p>
                    {c.items.length > 0 && (
                      <ul className="space-y-1.5">
                        {c.items.map((i, n) => (
                          <li key={n} className="text-xs flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
                            <span className={`shrink-0 font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLE[i.status]}`}>{statusText(i.status)}</span>
                            <span className="text-slate-700"><strong className="font-semibold">{i.requirement}</strong>{i.how ? ` — ${i.how}` : ''}{i.evidence ? <span className="block text-slate-500 italic">“{i.evidence.replace(/^[•\-*]\s*/, '')}”</span> : null}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
              <ul className="mt-4 space-y-1">
                {jobMatch.notes.map((n) => <li key={n} className="text-[11px] text-slate-500 flex gap-1.5"><Info className="w-3.5 h-3.5 shrink-0 mt-px" />{n}</li>)}
              </ul>
            </div>
          )}

          {/* Optional wording suggestions — applied only if the user ticks them */}
          {draft?.suggestions?.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
              <div className="flex items-center gap-2 mb-1">
                <PenLine className="w-5 h-5 text-navy" />
                <h3 className="font-bold text-slate-900">Suggested wording (optional)</h3>
              </div>
              <p className="text-xs text-slate-500 mb-4">Your converted resume keeps your own words. Tick a suggestion only if it is accurate — it is then used in your download.</p>
              <div className="space-y-2">
                {draft.suggestions.map((s) => (
                  <label key={s.id} className={`flex gap-3 p-3 rounded-xl border cursor-pointer ${accepted.includes(s.id) ? 'border-blue-300 bg-blue-50/50' : 'border-slate-100 bg-slate-50'}`}>
                    <input type="checkbox" className="mt-1 accent-blue-600" checked={accepted.includes(s.id)} onChange={() => toggleSuggestion(s.id)} />
                    <span className="text-xs">
                      <span className="block text-slate-500 line-through">{s.before}</span>
                      <span className="block text-slate-900 font-semibold">{s.after}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Convert & download CTA */}
          {!paymentId ? (
            <div className="bg-gradient-to-br from-navy via-[#0a2a78] to-[#081f5c] rounded-3xl p-8 md:p-10 text-center text-white relative overflow-hidden shadow-2xl mb-6">
              <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-90" />
              <h3 className="text-2xl md:text-3xl font-black mb-2">{useAi && aiText ? 'Download your AI-improved resume' : 'Convert to an ATS-friendly resume'}</h3>
              <p className="text-white/90 mb-5 max-w-xl mx-auto text-sm md:text-base">
                {useAi && aiText
                  ? `Your download uses the AI-improved version (ATS score ${aiResult?.ats_score}), laid out in a clean, single-column ATS format. It contains only facts from your own resume.`
                  : 'We restructure your own content into a clean, single-column ATS format: standard headings, plain-text contact details and tidy bullet points. Nothing is invented — wording changes are only the suggestions you tick above.'}
                {' '}Download it as LaTeX (open in Overleaf for a PDF in one click) or Word right after payment.
              </p>
              <div className="text-left bg-white/5 border border-white/10 rounded-2xl p-4 md:p-5 mb-6">
                <p className="flex items-center gap-2 font-bold mb-1"><LayoutTemplate className="w-5 h-5" /> Choose from {TEMPLATES.length} templates</p>
                <p className="text-white/70 text-xs mb-4">Every template is a single-column, ATS-safe LaTeX document that compiles on Overleaf or any TeX installation. After payment you can download any template at no extra cost.</p>
                <TemplatePicker value={template} onChange={setTemplate} resume={draft} dark />
              </div>
              <div className="flex items-end justify-center gap-2 mb-5">
                <span className="text-white/60 line-through text-lg">₹{ORIGINAL_PRICE_INR}</span>
                <span className="text-5xl font-black">₹{PRICE_INR}</span>
              </div>
              <button
                onClick={buy}
                disabled={paying || downloading}
                className="inline-flex items-center gap-2 bg-white text-slate-900 font-black text-base md:text-lg px-8 py-4 rounded-full hover:scale-105 transition-transform shadow-xl disabled:opacity-70 disabled:hover:scale-100"
              >
                {paying || downloading
                  ? <><Loader2 className="w-5 h-5 animate-spin" /> {downloading ? 'Preparing your resume...' : 'Opening payment...'}</>
                  : <><CreditCard className="w-5 h-5" /> Pay ₹{PRICE_INR} & Download</>}
              </button>
              <p className="text-white/75 text-xs mt-3 inline-flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> Secure payment by Razorpay · UPI · Cards · Netbanking · Wallets</p>
              {ALLOW_DEMO_PAYMENT && (
                <p className="mt-4 inline-block bg-amber-300 text-slate-900 text-xs font-bold px-3 py-1.5 rounded-full">
                  Test mode: NEXT_PUBLIC_RAZORPAY_KEY_ID is not set, so payment is simulated (local dev only).
                </p>
              )}
              {!RAZORPAY_KEY_ID && !ALLOW_DEMO_PAYMENT && (
                <p className="mt-4 inline-block bg-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-full">
                  Payments are not configured yet.
                </p>
              )}
            </div>
          ) : (
            <div className="bg-green-50 border-2 border-green-200 rounded-3xl p-8 text-center mb-6">
              <ShieldCheck className="w-12 h-12 text-green-600 mx-auto mb-3" />
              <h3 className="text-2xl font-black text-slate-900 mb-1 inline-flex items-center gap-2">Payment successful <PartyPopper className="w-6 h-6 text-amber-500" /></h3>
              <p className="text-slate-600 text-sm mb-1">Your ATS-friendly LaTeX resume has been downloaded.</p>
              <p className="text-slate-400 text-xs mb-6">Payment ID: {paymentId}{entitlement ? ' · verified' : ''}</p>
              {latex && latex.fonts.length > 0 && (
                <p className="text-left text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 mb-5 flex gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  Your resume contains Telugu text. Its font is not part of standard LaTeX installations, so the download is a .zip with main.tex and a fonts/ folder. Compile it with LuaLaTeX (in Overleaf: New Project → Upload Project, then Menu → Compiler → LuaLaTeX). The Word version also displays it correctly.
                </p>
              )}
              {latex && latex.fonts.length === 0 && latex.engine === 'lualatex' && (
                <p className="text-left text-xs bg-sky-50 border border-sky-200 text-sky-900 rounded-xl p-3 mb-5 flex gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  Your resume uses characters (such as ₹ or an Indian script) that need the LuaLaTeX compiler. “Open in Overleaf” sets this for you; elsewhere run lualatex instead of pdflatex.
                </p>
              )}
              <div className="text-left bg-white border border-green-100 rounded-2xl p-4 md:p-5 mb-5">
                <p className="flex items-center gap-2 font-bold text-slate-900 mb-1"><LayoutTemplate className="w-5 h-5 text-navy" /> Try another template</p>
                <p className="text-slate-500 text-xs mb-4">Included in your payment. Pick any of the {TEMPLATES.length} designs and download it.</p>
                <TemplatePicker value={template} onChange={(id) => { setTemplate(id); saveSession({ template: id }) }} resume={draft} />
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={() => download('tex')}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold px-7 py-3.5 rounded-full transition-all disabled:opacity-70"
                >
                  {downloading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />} Download {getTemplate(template).name} (LaTeX)
                </button>
                <button
                  onClick={() => download('overleaf')}
                  disabled={downloading}
                  title="Opens your resume as a new project on overleaf.com, where it compiles to PDF"
                  className="inline-flex items-center gap-2 bg-white border-2 border-green-600 text-green-700 hover:bg-green-50 font-bold px-7 py-3 rounded-full transition-all disabled:opacity-70"
                >
                  <ExternalLink className="w-5 h-5" /> Open in Overleaf
                </button>
                <button
                  onClick={() => download('docx')}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 bg-white border-2 border-slate-300 text-slate-700 hover:bg-slate-50 font-bold px-7 py-3 rounded-full transition-all disabled:opacity-70"
                >
                  <FileText className="w-5 h-5" /> Word (.docx)
                </button>
              </div>
              <p className="text-slate-500 text-xs mt-4">“Open in Overleaf” sends your resume to overleaf.com (a free online LaTeX editor) to compile it into a PDF. Check every detail before you send it to employers.</p>
              {latex && (
                <details className="text-left mt-5 bg-white border border-green-100 rounded-2xl p-4">
                  <summary className="cursor-pointer font-bold text-slate-900 text-sm inline-flex items-center gap-2"><Code2 className="w-4 h-4 text-navy" /> View LaTeX source ({latex.engine === 'pdflatex' ? 'pdfLaTeX' : 'LuaLaTeX'})</summary>
                  <div className="mt-3 flex justify-end">
                    <button type="button" onClick={copyLatex} className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline"><Copy className="w-3.5 h-3.5" /> Copy</button>
                  </div>
                  <pre className="mt-2 max-h-96 overflow-auto text-[11px] leading-relaxed bg-slate-950 text-slate-100 rounded-xl p-4 whitespace-pre">{latex.tex}</pre>
                </details>
              )}
            </div>
          )}

          {/* Strengths & Weaknesses */}
          <div className="grid md:grid-cols-2 gap-4 mb-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
                <h3 className="font-bold text-slate-900">What&apos;s working</h3>
              </div>
              <ul className="space-y-2">
                {(result.strengths.length ? result.strengths : ['Your resume has content we can work with']).map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700"><span className="text-green-500 mt-0.5">•</span><span>{s}</span></li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <XCircle className="w-5 h-5 text-red-500" />
                <h3 className="font-bold text-slate-900">Needs improvement</h3>
              </div>
              <ul className="space-y-2">
                {(result.weaknesses.length ? result.weaknesses : ['No major issues found']).map((w, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700"><span className="text-red-500 mt-0.5">•</span><span>{w}</span></li>
                ))}
              </ul>
            </div>
          </div>

          {result.recommendations.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-slate-900">Recommendations</h3>
              </div>
              <div className="space-y-3">
                {result.recommendations.map((r, i) => (
                  <div key={i} className="flex gap-3 p-3 bg-slate-50 border border-slate-100 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-400 to-navy text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm mb-0.5">{r.title}</p>
                      <p className="text-xs text-slate-600">{r.action}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.missing_keywords.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <Target className="w-5 h-5 text-blue-500" />
                <h3 className="font-bold text-slate-900">Missing keywords</h3>
                <span className="text-xs text-slate-500">(add the ones that are true for you)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {result.missing_keywords.map((k) => (
                  <span key={k} className="px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-semibold">{k}</span>
                ))}
              </div>
            </div>
          )}

          <div className="text-center mt-6">
            <button onClick={reset} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 underline">
              <RotateCcw className="w-3.5 h-3.5" /> Scan another resume
            </button>
          </div>
        </section>
      )}

      {/* How it works */}
      {!result && (
        <section className="max-w-5xl mx-auto px-4 pb-20">
          <h2 className="text-center text-3xl md:text-4xl font-black text-slate-900 mb-10">How it works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: Upload, t: '1. Upload', d: 'Upload your resume (PDF, Word, LaTeX or TXT) or paste the text.' },
              { icon: Gauge, t: '2. Get your ATS score', d: 'See your score out of 100, what is working, and exactly what to fix — free.' },
              { icon: Download, t: `3. Pay ₹${PRICE_INR} & download`, d: `Pick one of ${TEMPLATES.length} ATS-friendly LaTeX templates and download it instantly — edit it in Overleaf or any LaTeX editor.` },
            ].map((s) => (
              <div key={s.t} className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-navy flex items-center justify-center mx-auto mb-4">
                  <s.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-bold text-slate-900 mb-1">{s.t}</h3>
                <p className="text-sm text-slate-600">{s.d}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Footer />
    </main>
  )
}
