import { describe, expect, it } from 'vitest'
import { placeTooltip } from './HoverTooltip.tsx'

const viewport = { width: 1000, height: 800 }
const size = { width: 300, height: 200 }

describe('placeTooltip', () => {
  it('sits below and to the right of the cursor', () => {
    expect(placeTooltip({ x: 100, y: 100 }, size, viewport)).toEqual({ left: 116, top: 116 })
  })

  it('flips to the left near the right edge', () => {
    expect(placeTooltip({ x: 900, y: 100 }, size, viewport)).toEqual({ left: 584, top: 116 })
  })

  it('moves up near the bottom edge', () => {
    expect(placeTooltip({ x: 100, y: 750 }, size, viewport)).toEqual({ left: 116, top: 592 })
  })

  it('never leaves the screen, even when too big to fit beside the cursor', () => {
    expect(placeTooltip({ x: 200, y: 100 }, { width: 900, height: 900 }, viewport)).toEqual({ left: 8, top: 8 })
  })
})
