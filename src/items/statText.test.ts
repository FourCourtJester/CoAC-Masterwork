import { describe, expect, it } from 'vitest'
import { itemStatsShort } from './statText.ts'

describe('itemStatsShort', () => {
  it('puts the same resistance to every school on one line', () => {
    const all = { holy: 25, fire: 25, nature: 25, frost: 25, shadow: 25, arcane: 25 }
    expect(itemStatsShort({ stats: { stamina: 10 }, resistances: all })).toBe('10 Sta · 25 All Res')
    expect(itemStatsShort({ stats: {}, resistances: { ...all, fire: 30 } })).toContain('30 Fire Res')
    expect(itemStatsShort({ stats: {}, resistances: { fire: 10, frost: 10 } })).toBe('10 Fire Res · 10 Frost Res')
  })
})
