import { describe, expect, it } from 'vitest'
import type { Item, ItemDataFile } from '../../coac-spellbook/schema/schema.ts'
import { equippedItems, findRoll, itemRolls, rollIds, withRoll } from './rolls.ts'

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
  it('keeps a suffix given to different stats as separate rolls, each with only its own stats', () => {
    // Thorium Leggings' group gives "of the Swift Blade" to three different sets of three stats;
    // the game rolls one of them, never all seven.
    const file = {
      enchantments: {
        1: { text: '+4 Strength', stats: { strength: 4 } },
        2: { text: '+3 Critical Strike Rating', stats: { critRating: 3 } },
        3: { text: '+3 Haste Rating', stats: { hasteRating: 3 } },
        4: { text: '+3 Expertise Rating', stats: { expertiseRating: 3 } },
        5: { text: '+5 Strength', stats: { strength: 5 } },
        6: { text: '+8 Agility', stats: { agility: 8 } },
      },
      randomEnchants: {
        7: [
          { id: 101, suffix: 'of the Swift Blade', chance: 1, enchantments: [1, 2, 3] },
          { id: 102, suffix: 'of the Swift Blade', chance: 1, enchantments: [1, 2, 4] },
          { id: 103, suffix: 'of the Swift Blade', chance: 1, enchantments: [5, 2, 4] },
          { id: 104, suffix: 'of Agility', chance: 1, enchantments: [6] },
        ],
      },
      randomSuffixes: {},
    } as Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>
    const item = { id: 12414, name: 'Thorium Leggings', stats: {}, randomEnchant: { kind: 'property', group: 7 } } as unknown as Item
    const rolls = itemRolls(item, file)
    expect(rolls.map((r) => r.key)).toEqual([
      'of the Swift Blade (critRating, hasteRating, strength)',
      'of the Swift Blade (critRating, expertiseRating, strength)',
      'of Agility',
    ])
    expect(rolls[0]).toMatchObject({ suffix: 'of the Swift Blade', stats: { strength: 4, critRating: 3, hasteRating: 3 }, ids: [101] })
    // +4 or +5 Strength with the same other stats is one roll in two versions.
    expect(rolls[1]).toMatchObject({ stats: { strength: 5, critRating: 3, expertiseRating: 3 }, low: { strength: 4 }, chance: 2, ids: [102, 103] })
    expect(withRoll(item, rolls[1]).name).toBe('Thorium Leggings of the Swift Blade')
    // A key saved as only the suffix (before the split) finds the first of them.
    expect(findRoll(rolls, 'of the Swift Blade')).toBe(rolls[0])
    // Links go by the game's ID, which finds the right one.
    const ids = rollIds(new Map([[item.id, item]]), file)
    expect(ids.suffixOf(item.id, 103)).toBe('of the Swift Blade (critRating, expertiseRating, strength)')
    expect(ids.idOf(item.id, 'of the Swift Blade (critRating, expertiseRating, strength)')).toBe(102)
    const worn = equippedItems({ legs: item.id }, { legs: rolls[1]!.key }, new Map([[item.id, item]]), file).get('legs')
    expect(worn?.stats).toEqual({ strength: 5, critRating: 3, expertiseRating: 3 })
  })
})
