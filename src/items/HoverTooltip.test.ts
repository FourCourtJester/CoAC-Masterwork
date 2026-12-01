import { describe, expect, it } from 'vitest'
import { placeBeside, placeTooltip } from './HoverTooltip.tsx'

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

describe('placeBeside', () => {
  const viewport = { width: 1920, height: 1080 }
  const size = { width: 300, height: 400 }
  const slot = { left: 100, right: 400, top: 200, bottom: 280 }

  it('opens beside the element, top edges aligned', () => {
    expect(placeBeside(slot, 'right', size, viewport)).toEqual({ left: 410, top: 200 })
    expect(placeBeside({ left: 1500, right: 1800, top: 200, bottom: 280 }, 'left', size, viewport)).toEqual({
      left: 1190,
      top: 200,
    })
  })

  it('flips when there is no room, and stays on screen', () => {
    expect(placeBeside({ left: 1500, right: 1800, top: 900, bottom: 980 }, 'right', size, viewport)).toEqual({
      left: 1190,
      top: 672,
    })
    expect(placeBeside({ left: 800, right: 1000, top: 900, bottom: 980 }, 'above', size, viewport)).toEqual({
      left: 800,
      top: 490,
    })
    expect(placeBeside({ left: 800, right: 1000, top: 100, bottom: 180 }, 'above', size, viewport)).toEqual({
      left: 800,
      top: 190,
    })
  })
})
