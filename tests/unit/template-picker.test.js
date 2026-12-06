// The template picker renders the 200+ template catalogue without crashing,
// one page at a time, with the selected template always visible.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import TemplatePicker from '../../components/TemplatePicker.jsx'
import { TEMPLATES, LAYOUTS, PALETTES } from '../../lib/templates.js'

const render = (props) => renderToStaticMarkup(createElement(TemplatePicker, { onChange: () => {}, ...props }))
const cards = (html) => (html.match(/role="radio"/g) || []).length

describe('TemplatePicker', () => {
  it('shows the first page of templates, layout chips and colour swatches', () => {
    const html = render({ value: 'classic-navy', resume: { name: 'Meera Nair', sections: [{ title: 'Skills' }] } })
    expect(cards(html)).toBe(24)
    expect(html).toContain(`${TEMPLATES.length} templates`)
    expect(html).toContain(`Show more (${TEMPLATES.length - 24} left)`)
    for (const l of LAYOUTS) expect(html).toContain(`>${l.name}</button>`)
    for (const p of PALETTES) expect(html).toContain(`aria-label="${p.name}"`)
    expect(html).toContain('MEERA NAIR')
  })
  it('puts the selected template first even when it is far down the list', () => {
    const last = TEMPLATES[TEMPLATES.length - 1]
    const html = render({ value: last.id })
    const firstCard = html.indexOf('role="radio"')
    expect(html.slice(firstCard, firstCard + 200)).toContain('aria-checked="true"')
    expect(html).toContain(last.name)
  })
  it('renders a preview for every layout without errors', () => {
    for (const l of LAYOUTS) {
      const t = TEMPLATES.find((x) => x.layout === l.id)
      expect(() => render({ value: t.id, dark: true })).not.toThrow()
    }
  })
})
