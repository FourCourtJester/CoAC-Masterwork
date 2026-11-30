import { describe, expect, it } from 'vitest'
import { statLines } from './statOrder.ts'

describe('statLines', () => {
  it('orders core stats, then resistances, then green stats, each in a fixed order', () => {
    const lines = statLines(
      { pvePower: 38, stamina: 34, critRating: 12, strength: 29, hitRating: 8, intellect: 5 },
      { shadow: 12, fire: 18 },
    )
    expect(lines.map((l) => (l.kind === 'resistance' ? l.school : l.stat))).toEqual([
      'strength',
      'stamina',
      'intellect',
      'fire',
      'shadow',
      'hitRating',
      'critRating',
      'pvePower',
    ])
  })

  it('drops zero values', () => {
    expect(statLines({ strength: 0, agility: 3 })).toEqual([{ kind: 'core', stat: 'agility', value: 3 }])
  })
})
