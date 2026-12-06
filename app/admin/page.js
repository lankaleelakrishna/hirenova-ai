'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Lock, LogOut, ExternalLink, Save, Upload, Trash2, Loader2, ImageIcon, AlertTriangle, Megaphone,
} from 'lucide-react'
import { AdPreview } from '@/components/AdSlot'
import { PLACEMENTS, adStatus } from '@/lib/ads'

const STATUS = {
  live: ['Live', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
  scheduled: ['Scheduled', 'bg-amber-50 text-amber-700 border-amber-200'],
  expired: ['Expired', 'bg-slate-100 text-slate-600 border-slate-200'],
  off: ['Off', 'bg-slate-100 text-slate-500 border-slate-200'],
}

const input = 'w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400'
const label = 'block text-xs font-semibold text-slate-600 mb-1'

// ─── Login ───────────────────────────────────────────────────────────────────

function Login({ onDone, configured }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (res.ok) onDone()
    else toast.error(data.error || 'Login failed.')
  }

  return (
    <div className="min-h-screen bg-[#eef4ff] flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-xl shadow-blue-900/5 p-8">
        <div className="w-12 h-12 rounded-xl bg-navy text-white flex items-center justify-center mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-black text-ink">Admin login</h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">Only the site admin can manage advertisements.</p>
        {!configured && (
          <p className="mb-4 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3">
            ADMIN_PASSWORD is not set yet. Add it to your environment variables (Vercel → Settings → Environment Variables, or .env.local for local dev), then restart.
          </p>
        )}
        <label className={label} htmlFor="pw">Password</label>
        <input id="pw" type="password" autoComplete="current-password" autoFocus className={input}
          value={password} onChange={e => setPassword(e.target.value)} />
        <button disabled={busy || !password}
          className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-dark text-white font-semibold py-2.5 rounded-full disabled:opacity-60">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Log in
        </button>
      </form>
    </div>
  )
}

// ─── One placement editor ────────────────────────────────────────────────────

function AdEditor({ meta, ad, onChange, storageReady }) {
  const fileRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const set = (field, value) => onChange({ ...ad, [field]: value })
  const [statusText, statusCls] = STATUS[adStatus(ad)]

  async function upload(file) {
    if (!file) return
    setUploading(true)
    const form = new FormData()
    form.append('file', file)
    form.append('placement', meta.key)
    const res = await fetch('/api/admin/upload', { method: 'POST', body: form })
    const data = await res.json().catch(() => ({}))
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''
    if (res.ok) {
      set('image', data.url)
      toast.success('Image uploaded. Click "Save changes" to publish it.')
    } else {
      toast.error(data.error || 'Upload failed.')
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-slate-100">
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-bold text-ink">{meta.name}</h2>
          <p className="text-xs text-slate-500">{meta.where}</p>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusCls}`}>{statusText}</span>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <span className="text-sm text-slate-600">Show ad</span>
          <button type="button" role="switch" aria-checked={ad.enabled} onClick={() => set('enabled', !ad.enabled)}
            className={`relative w-11 h-6 rounded-full transition-colors ${ad.enabled ? 'bg-navy' : 'bg-slate-300'}`}>
            <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${ad.enabled ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </label>
      </header>

      <div className="grid lg:grid-cols-2 gap-6 p-6">
        {/* Form */}
        <div className="grid sm:grid-cols-2 gap-4 content-start">
          <div className="sm:col-span-2">
            <label className={label}>Headline</label>
            <input className={input} value={ad.title} maxLength={120} onChange={e => set('title', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Short description (optional)</label>
            <input className={input} value={ad.subtitle} maxLength={200} onChange={e => set('subtitle', e.target.value)} />
          </div>
          <div>
            <label className={label}>Button text</label>
            <input className={input} value={ad.cta} maxLength={40} onChange={e => set('cta', e.target.value)} />
          </div>
          <div>
            <label className={label}>Advertiser name (optional)</label>
            <input className={input} value={ad.brand} maxLength={40} onChange={e => set('brand', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Link (https://… or a page like /contact)</label>
            <input className={input} value={ad.href} maxLength={500} placeholder="https://advertiser.com" onChange={e => set('href', e.target.value)} />
          </div>
          <div>
            <label className={label}>Start date (optional)</label>
            <input type="date" className={input} value={ad.start} onChange={e => set('start', e.target.value)} />
          </div>
          <div>
            <label className={label}>End date (optional)</label>
            <input type="date" className={input} value={ad.end} onChange={e => set('end', e.target.value)} />
          </div>

          <div className="sm:col-span-2">
            <label className={label}>Image</label>
            <div className="flex items-center gap-3">
              <div className="w-20 h-14 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                {ad.image
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={ad.image} alt="" className="w-full h-full object-contain" />
                  : <ImageIcon className="w-5 h-5 text-slate-300" />}
              </div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden"
                onChange={e => upload(e.target.files?.[0])} />
              <button type="button" disabled={uploading || !storageReady} onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-sm font-semibold border border-slate-200 hover:border-blue-300 px-3 py-2 rounded-lg disabled:opacity-50">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {ad.image ? 'Replace' : 'Upload'}
              </button>
              {ad.image && (
                <button type="button" onClick={() => set('image', '')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg">
                  <Trash2 className="w-4 h-4" /> Remove
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">{meta.imageHint}. PNG, JPG, WEBP or GIF, up to 4 MB.</p>
          </div>
        </div>

        {/* Preview */}
        <div>
          <p className={label}>Preview</p>
          <div className={`rounded-xl p-4 ${meta.variant === 'compact' ? 'bg-footer-bg' : 'bg-[#eef4ff]'} ${ad.enabled ? '' : 'opacity-50'}`}>
            <div className={meta.variant === 'side' ? 'w-full max-w-[300px] mx-auto' : ''}>
              <AdPreview ad={ad} variant={meta.variant} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const [session, setSession] = useState(null)
  const [ads, setAds] = useState(null)
  const [savedJson, setSavedJson] = useState('')
  const [saving, setSaving] = useState(false)

  async function loadSession() {
    const s = await fetch('/api/admin/session', { cache: 'no-store' }).then(r => r.json())
    setSession(s)
    if (s.admin) {
      const data = await fetch('/api/admin/ads', { cache: 'no-store' }).then(r => r.json())
      setAds(data)
      setSavedJson(JSON.stringify(data))
    }
  }

  useEffect(() => { loadSession() }, [])

  const dirty = ads && JSON.stringify(ads) !== savedJson

  useEffect(() => {
    if (!dirty) return
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function save() {
    setSaving(true)
    const res = await fetch('/api/admin/ads', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ads),
    })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (res.ok) {
      setAds(data)
      setSavedJson(JSON.stringify(data))
      toast.success('Saved. The website updates within a minute.')
    } else if (res.status === 401) {
      toast.error(data.error)
      setSession(s => ({ ...s, admin: false }))
    } else {
      toast.error(data.error || 'Could not save.')
    }
  }

  async function logout() {
    await fetch('/api/admin/login', { method: 'DELETE' })
    setAds(null)
    setSession(s => ({ ...s, admin: false }))
  }

  if (!session) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-navy" /></div>
  }
  if (!session.admin) return <Login configured={session.adminConfigured} onDone={loadSession} />
  if (!ads) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-navy" /></div>
  }

  return (
    <div className="min-h-screen bg-[#eef4ff]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
          <Megaphone className="w-5 h-5 text-navy" />
          <h1 className="font-black text-ink text-lg flex-1">Ad Manager</h1>
          <Link href="/" target="_blank" className="hidden sm:inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-navy">
            View site <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button onClick={save} disabled={!dirty || saving || !session.storageConfigured}
            className="inline-flex items-center gap-2 bg-navy hover:bg-navy-dark text-white text-sm font-semibold px-4 py-2 rounded-full disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {dirty ? 'Save changes' : 'Saved'}
          </button>
          <button onClick={logout} className="p-2 text-slate-500 hover:text-red-600" aria-label="Log out" title="Log out">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {!session.storageConfigured && (
          <div className="flex gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <p>
              <strong>Storage is not connected,</strong> so you can look around but not save or upload.
              In Vercel, open your project → <strong>Storage</strong> → create a <strong>Blob</strong> store and connect it.
              For local testing, copy its <code>BLOB_READ_WRITE_TOKEN</code> into <code>.env.local</code> and restart <code>npm run dev</code>.
            </p>
          </div>
        )}

        {session.storageMode === 'local' && (
          <div className="flex gap-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-xl p-4 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <p>
              <strong>Local test mode:</strong> ads and images are saved on this computer only (in the <code>.local-ads</code> folder).
              On Vercel they are saved in Blob storage, so set up the live ads there after deploying.
            </p>
          </div>
        )}

        {PLACEMENTS.map(meta => (
          <AdEditor key={meta.key} meta={meta} ad={ads[meta.key]} storageReady={session.storageConfigured}
            onChange={next => setAds(a => ({ ...a, [meta.key]: next }))} />
        ))}
      </main>
    </div>
  )
}
