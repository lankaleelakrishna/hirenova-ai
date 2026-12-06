'use client'

import { Check } from 'lucide-react'
import { TEMPLATES } from '@/lib/templates'

const rgb = (c) => `rgb(${c.join(',')})`
const tint = (c) => rgb(c.map((v) => Math.round(v + (255 - v) * 0.88)))

/** Small paper preview of a template, using the person's own name and headings. */
function Thumb({ t, resume }) {
  const accent = rgb(t.accent)
  const center = t.align === 'center'
  const sections = (resume?.sections?.length ? resume.sections.map((s) => s.title) : ['Summary', 'Skills', 'Experience', 'Education']).slice(0, 4)
  const name = (resume?.name || 'Your Name').toUpperCase()
  const line = (w, key) => <div key={key} className="h-[3px] rounded-full bg-slate-200" style={{ width: `${w}%` }} />

  return (
    <div className={`aspect-[1/1.414] bg-white rounded-md shadow-inner border border-slate-200 overflow-hidden ${t.id === 'compact' ? 'p-2' : 'p-2.5'}`}
      style={{ fontFamily: t.font === 'times' ? 'Georgia, "Times New Roman", serif' : 'Helvetica, Arial, sans-serif' }}>
      {t.header === 'band' ? (
        <div className={`-mx-2.5 -mt-2.5 px-2.5 pt-2.5 pb-2 ${center ? 'text-center' : ''}`} style={{ background: accent }}>
          <p className="font-bold leading-tight truncate text-white" style={{ fontSize: 9 }}>{name}</p>
          <div className={`mt-1 flex ${center ? 'justify-center' : ''}`}><div className="h-[3px] w-[70%] rounded-full bg-white/50" /></div>
        </div>
      ) : (
        <>
          <div className={center ? 'text-center' : ''}>
            <p className="font-bold leading-tight truncate" style={{ color: accent, fontSize: t.id === 'compact' ? 8 : 9 }}>{name}</p>
            <div className={`mt-1 flex ${center ? 'justify-center' : ''}`}>{line(70, 'c')}</div>
          </div>
          {center && t.heading !== 'plain' && <div className="mt-1.5 h-[1.5px]" style={{ background: accent }} />}
        </>
      )}

      <div className={t.id === 'compact' ? 'mt-1.5 space-y-1.5' : 'mt-2 space-y-2'}>
        {sections.map((title) => (
          <div key={title}>
            {t.heading === 'bar' ? (
              <div className="flex items-center gap-1">
                <span className="w-[2px] h-2 rounded-sm" style={{ background: accent }} />
                <p className="font-bold uppercase truncate" style={{ color: accent, fontSize: 5.5 }}>{title}</p>
              </div>
            ) : t.heading === 'shaded' ? (
              <p className="font-bold uppercase truncate px-1 py-[1px] rounded-[1px]" style={{ color: accent, background: tint(t.accent), fontSize: 5.5 }}>{title}</p>
            ) : (
              <p className={`font-bold uppercase truncate ${t.heading === 'center' || (t.heading === 'plain' && center) ? 'text-center' : ''}`} style={{ color: accent, fontSize: 5.5 }}>{title}</p>
            )}
            {(t.heading === 'rule' || t.heading === 'center') && <div className="mt-[2px] h-px" style={{ background: accent }} />}
            {t.heading === 'double' && <div className="mt-[2px] h-[3px] border-y" style={{ borderColor: accent }} />}
            {t.heading === 'underline' && <div className="mt-[2px] h-[2px] w-5 rounded-full" style={{ background: accent }} />}
            <div className="mt-1 space-y-[3px]">
              {line(95, 1)}{line(85, 2)}{t.id !== 'compact' && line(60, 3)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function TemplatePicker({ value, onChange, resume, dark = false }) {
  return (
    <div role="radiogroup" aria-label="Resume template" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {TEMPLATES.map((t) => {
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
  )
}
