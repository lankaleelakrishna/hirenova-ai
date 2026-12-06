'use client'

import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { TEMPLATES, LAYOUTS, PALETTES, FONTS } from '@/lib/templates'

const PAGE = 24
const rgb = (c) => `rgb(${c.join(',')})`
const tint = (c, k = 0.88) => rgb(c.map((v) => Math.round(v + (255 - v) * k)))

/** Small paper preview of a template, using the person's own name and headings. */
function Thumb({ t, resume }) {
  const accent = rgb(t.accent)
  const center = t.align === 'center'
  const banner = t.header.startsWith('banner')
  const sections = (resume?.sections?.length ? resume.sections.map((s) => s.title) : ['Summary', 'Skills', 'Experience', 'Education']).slice(0, 4)
  const rawName = resume?.name || 'Your Name'
  const name = t.heading === 'smallcaps' ? rawName : rawName.toUpperCase()
  const line = (w, key, cls = 'bg-slate-200') => <div key={key} className={`h-[3px] rounded-full ${cls}`} style={{ width: `${w}%` }} />
  const pad = t.compact ? 'p-2' : 'p-2.5'

  const headingEl = (title) => {
    const label = t.heading === 'smallcaps' ? title : title.toUpperCase()
    const text = (extra = {}, cls = '') => <p className={`font-bold truncate ${cls}`} style={{ color: accent, fontSize: 5.5, ...extra }}>{label}</p>
    switch (t.heading) {
      case 'bar':
        return <div className="flex items-center gap-1"><span className="w-[2px] h-2 rounded-sm" style={{ background: accent }} />{text()}</div>
      case 'shaded':
        return <p className="font-bold truncate px-1 py-[1px] rounded-[1px]" style={{ color: accent, background: tint(t.accent), fontSize: 5.5 }}>{label}</p>
      case 'filled':
        return <p className="font-bold truncate px-1 py-[1px] rounded-[1px] text-white" style={{ background: accent, fontSize: 5.5 }}>{label}</p>
      case 'leader':
        return <div className="flex items-center gap-1">{text({}, 'shrink-0')}<div className="flex-1 h-px" style={{ background: accent }} /></div>
      case 'center':
        return <>{text({}, 'text-center')}<div className="mt-[2px] h-px" style={{ background: accent }} /></>
      case 'double':
        return <>{text()}<div className="mt-[2px] h-[3px] border-y" style={{ borderColor: accent }} /></>
      case 'underline':
        return <>{text()}<div className="mt-[2px] h-[2px] w-5 rounded-full" style={{ background: accent }} /></>
      case 'smallcaps':
        return text({ fontVariant: 'small-caps', fontWeight: 600, fontSize: 6.5 })
      case 'ruleabove':
        return <><div className="mb-[2px] h-[1.5px]" style={{ background: accent }} />{text()}</>
      default:
        return <>{text()}<div className="mt-[2px] h-px" style={{ background: accent }} /></>
    }
  }

  return (
    <div className={`aspect-[1/1.414] bg-white rounded-md shadow-inner border border-slate-200 overflow-hidden ${pad}`}
      style={{ fontFamily: (FONTS[t.fontKey] || FONTS.lmodern).css }}>
      {t.header === 'topline' && <div className="-mx-2.5 -mt-2.5 mb-1.5 h-[3px]" style={{ background: accent }} />}
      {banner ? (
        <div className={`px-1.5 pt-1.5 pb-1.5 rounded-[2px] ${center ? 'text-center' : ''}`} style={{ background: accent }}>
          <p className="font-bold leading-tight truncate text-white" style={{ fontSize: 9 }}>{name}</p>
          <div className={`mt-1 flex ${center ? 'justify-center' : ''}`}>{line(70, 'c', 'bg-white/50')}</div>
        </div>
      ) : (
        <div className={center ? 'text-center' : ''}>
          <p className="font-bold leading-tight truncate" style={{ color: accent, fontSize: t.compact ? 8 : 9 }}>{name}</p>
          <div className={`mt-1 flex ${center ? 'justify-center' : ''}`}>{line(70, 'c')}</div>
          {t.header === 'center-rule' && <div className="mt-1 h-[1.5px]" style={{ background: accent }} />}
        </div>
      )}
      <div className={t.compact ? 'mt-1.5 space-y-1' : 'mt-2 space-y-2'}>
        {sections.map((title) => (
          <div key={title}>
            {headingEl(title)}
            <div className="mt-1 space-y-[3px]">{line(95, 1)}{line(85, 2)}{!t.compact && line(60, 3)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Template chooser: 200+ LaTeX templates, filterable by layout, colour and
 * name, shown a page at a time so the grid stays fast.
 */
export default function TemplatePicker({ value, onChange, resume, dark = false }) {
  const [layout, setLayout] = useState('all')
  const [palette, setPalette] = useState('all')
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = TEMPLATES.filter((t) =>
      (layout === 'all' || t.layout === layout) &&
      (palette === 'all' || t.palette === palette) &&
      (!q || `${t.name} ${t.desc}`.toLowerCase().includes(q)))
    // Keep the chosen template visible at the front.
    const i = filtered.findIndex((t) => t.id === value)
    return i > 0 ? [filtered[i], ...filtered.slice(0, i), ...filtered.slice(i + 1)] : filtered
  }, [layout, palette, query, value])

  const reset = (fn) => (v) => { fn(v); setShown(PAGE) }
  const chip = (active) => `px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
    active ? 'bg-sky-400 text-white' : dark ? 'bg-white/10 text-white/80 hover:bg-white/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`

  return (
    <div>
      <div className="space-y-3 mb-4">
        <div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${dark ? 'bg-white/10' : 'bg-slate-100'}`}>
          <Search className={`w-4 h-4 ${dark ? 'text-white/60' : 'text-slate-400'}`} />
          <input value={query} onChange={(e) => reset(setQuery)(e.target.value)} placeholder={`Search ${TEMPLATES.length} templates (e.g. "navy", "banner", "Garamond")`}
            aria-label="Search templates"
            className={`w-full bg-transparent text-sm focus:outline-none ${dark ? 'text-white placeholder:text-white/50' : 'text-slate-800 placeholder:text-slate-400'}`} />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Layout">
          <button type="button" className={chip(layout === 'all')} onClick={() => reset(setLayout)('all')}>All layouts</button>
          {LAYOUTS.map((l) => (
            <button key={l.id} type="button" title={l.desc} className={chip(layout === l.id)} onClick={() => reset(setLayout)(l.id)}>{l.name}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Colour">
          <button type="button" className={chip(palette === 'all')} onClick={() => reset(setPalette)('all')}>All colours</button>
          {PALETTES.map((p) => (
            <button key={p.id} type="button" title={p.name} aria-label={p.name} aria-pressed={palette === p.id} onClick={() => reset(setPalette)(p.id)}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${palette === p.id ? 'border-sky-400 scale-110' : dark ? 'border-white/30' : 'border-white shadow'}`}
              style={{ background: rgb(p.rgb) }} />
          ))}
        </div>
        <p className={`text-xs ${dark ? 'text-white/60' : 'text-slate-500'}`}>{list.length} template{list.length === 1 ? '' : 's'}</p>
      </div>

      <div role="radiogroup" aria-label="Resume template" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {list.slice(0, shown).map((t) => {
          const selected = t.id === value
          return (
            <button key={t.id} type="button" role="radio" aria-checked={selected} onClick={() => onChange(t.id)}
              className={`relative text-left rounded-xl p-2 transition-all ${
                selected
                  ? 'bg-white ring-4 ring-sky-400 shadow-xl scale-[1.03]'
                  : dark ? 'bg-white/10 hover:bg-white/20 ring-1 ring-white/20' : 'bg-white hover:shadow-md ring-1 ring-slate-200'
              }`}>
              {selected && (
                <span className="absolute -top-2 -right-2 z-10 w-6 h-6 rounded-full bg-sky-400 text-white flex items-center justify-center shadow">
                  <Check className="w-4 h-4" strokeWidth={3} />
                </span>
              )}
              <Thumb t={t} resume={resume} />
              <p className={`mt-2 text-sm font-bold ${selected || !dark ? 'text-ink' : 'text-white'}`}>{t.name}</p>
              <p className={`text-[11px] leading-snug ${selected || !dark ? 'text-slate-500' : 'text-white/70'}`}>{t.desc}</p>
            </button>
          )
        })}
      </div>
      {list.length === 0 && <p className={`text-sm text-center py-6 ${dark ? 'text-white/70' : 'text-slate-500'}`}>No template matches — clear a filter.</p>}
      {shown < list.length && (
        <div className="text-center mt-4">
          <button type="button" onClick={() => setShown((n) => n + PAGE)}
            className={`px-5 py-2 rounded-full text-sm font-bold ${dark ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
            Show more ({list.length - shown} left)
          </button>
        </div>
      )}
    </div>
  )
}
