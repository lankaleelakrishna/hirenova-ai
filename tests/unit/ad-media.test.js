// How an uploaded ad image is fitted into its frame, and the display domain.
import { describe, it, expect } from 'vitest'
import { chooseFit, displayHost } from '../../components/AdSlot.jsx'

describe('chooseFit', () => {
  it('treats small artwork as a logo (shown whole, padded)', () => {
    expect(chooseFit(360, 120, 420, 236)).toBe('logo')
    expect(chooseFit(200, 200, 56, 56)).toBe('logo')
  })

  it('fills the frame only when the shapes nearly match', () => {
    expect(chooseFit(1600, 900, 420, 236)).toBe('cover') // 16:9 in a 16:9 banner
    expect(chooseFit(1200, 900, 200, 150)).toBe('cover') // 4:3 in the 4:3 side card
    expect(chooseFit(1080, 1080, 56, 56)).toBe('cover') // square in the square footer thumb
  })

  it('never crops when the shapes differ (text and logos stay visible)', () => {
    expect(chooseFit(1080, 1080, 420, 236)).toBe('contain')
    expect(chooseFit(900, 1350, 420, 236)).toBe('contain')
    expect(chooseFit(1600, 900, 200, 150)).toBe('contain')
  })

  it('falls back to contain when sizes are unknown', () => {
    expect(chooseFit(0, 0, 420, 236)).toBe('contain')
    expect(chooseFit(1600, 900, 0, 0)).toBe('contain')
  })
})

describe('displayHost', () => {
  it('shows the bare domain of external links only', () => {
    expect(displayHost('https://www.acme.com/courses?x=1')).toBe('acme.com')
    expect(displayHost('https://play.google.com/store/apps')).toBe('play.google.com')
    expect(displayHost('/contact')).toBe('')
    expect(displayHost('')).toBe('')
  })
})
