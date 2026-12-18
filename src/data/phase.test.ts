import { describe, expect, it } from 'vitest'
import { phaseLabel } from './phase.ts'

describe('phaseLabel', () => {
  it('numbers the server stages as players do, with normal and Heroic dungeons as Phase 0', () => {
    expect([0, 1, 2, 3, 4, 8].map(phaseLabel)).toEqual([0, 0, 1, 2, 3, 7])
  })
})
