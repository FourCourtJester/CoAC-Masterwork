import { describe, expect, it } from 'vitest'
import type { Item, ItemDataFile } from '../data/schema.ts'
import { itemRolls, withRoll } from './rolls.ts'

describe('itemRolls', () => {
  it('lists each suffix once, with the chance of all its versions and the range of its stats', () => {
    // Heroic Vice Grips' group lists "of the Bear" four times, as +11 or +12 of each stat.
    const file = {
      enchantments: {
        1: { text: '+11 Stamina', stats: { stamina: 11 } },
        2: { text: '+12 Stamina', stats: { stamina: 12 } },
        3: { text: '+34 Attack Power', stats: { attackPower: 34 } },
        4: { text: '+11 Strength', stats: { strength: 11 } },
      },
      randomEnchants: {
        783: [
          { suffix: 'of the Bear', chance: 1.21, enchantments: [1, 4] },
          { suffix: 'of Power', chance: 12.4, enchantments: [3] },
          { suffix: 'of the Bear', chance: 1.21, enchantments: [2, 4] },
        ],
      },
      randomSuffixes: {},
    } as Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>
    const item = { randomEnchant: { kind: 'property', group: 783 } } as Item
    const rolls = itemRolls(item, file)
    expect(rolls.map((r) => r.suffix)).toEqual(['of the Bear', 'of Power'])
    expect(rolls[0]!.chance).toBeCloseTo(2.42)
    expect(rolls[1]!.chance).toBe(12.4)
    // Each stat counts at its highest; the lowest is kept only where it differs.
    expect(rolls[0]).toMatchObject({ stats: { stamina: 12, strength: 11 }, low: { stamina: 11, strength: 11 } })
    expect(rolls[1]!.low).toBeUndefined()
  })
  it('keeps rolls that only give a resistance, and adds it to the rolled item', () => {
    // Heroic Dragoneye Coif rolls "of Frost Resistance", +14 or +15, and nothing else.
    const file = {
      enchantments: {
        1302: { text: '+14 Frost Resistance', resistances: { frost: 14 } },
        1303: { text: '+15 Frost Resistance', resistances: { frost: 15 } },
        1348: { text: '+14 Fire Resistance', resistances: { fire: 14 } },
      },
      randomEnchants: {
        3304: [
          { suffix: 'of Frost Resistance', chance: 10, enchantments: [1302] },
          { suffix: 'of Frost Resistance', chance: 10, enchantments: [1303] },
          { suffix: 'of Fire Resistance', chance: 10, enchantments: [1348] },
        ],
      },
      randomSuffixes: {},
    } as Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>
    const item = { name: 'Dragoneye Coif', stats: { stamina: 20 }, resistances: { frost: 5 }, randomEnchant: { kind: 'property', group: 3304 } } as Item
    const rolls = itemRolls(item, file)
    expect(rolls.map((r) => r.suffix)).toEqual(['of Frost Resistance', 'of Fire Resistance'])
    expect(rolls[0]).toMatchObject({ stats: {}, chance: 20, resistances: { frost: 15 }, lowResistances: { frost: 14 } })
    expect(rolls[1]!.lowResistances).toBeUndefined()
    const rolled = withRoll(item, rolls[0])
    expect(rolled).toMatchObject({ name: 'Dragoneye Coif of Frost Resistance', stats: { stamina: 20 }, resistances: { frost: 20 } })
    expect(rolled.randomEnchant).toBeUndefined()
  })
})
