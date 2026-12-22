import { describe, expect, it } from 'vitest'
import type { Consumable, Item } from '../../coac-spellbook/schema/schema.ts'
import {
  activeConsumables,
  chooseConsumable,
  cleanConsumables,
  consumableFits,
  consumableScore,
  consumableStatEffects,
  consumableStats,
  parseConsumables,
  serializeConsumables,
} from './consumables.ts'
import { CONSUMABLES } from './talents.ts'

const consumable = (id: number, kind: Consumable['kind'], extra: Partial<Consumable> = {}): Consumable => ({
  id,
  name: `Consumable ${id}`,
  quality: 1,
  kind,
  text: '',
  effects: [],
  sources: [],
  phase: 1,
  ...extra,
})

const flask = consumable(1, 'flask', { effects: [{ target: 'spellPower', value: 60 }] })
const battle = consumable(2, 'battleElixir', { effects: [{ target: 'agility', value: 25 }, { target: 'critRating', value: 10 }] })
const guardian = consumable(3, 'guardianElixir', { effects: [{ target: 'armor', value: 450 }] })
const food = consumable(4, 'food', { effects: [{ target: 'stamina', value: 12 }] })
/** For swords and daggers only (subclasses 7 and 15). */
const stone = consumable(5, 'weapon', { weapons: (1 << 7) | (1 << 15), effects: [{ target: 'critRating', value: 14 }] })
const oil = consumable(6, 'weapon', { effects: [{ target: 'spellPower', value: 24 }] })
/** Warlocks only (class 9). */
const spellstone = consumable(7, 'weapon', { classMask: 1 << 8, effects: [{ target: 'critSpellRating', value: 14 }] })
const byId = new Map([flask, battle, guardian, food, stone, oil, spellstone].map((c) => [c.id, c]))

const weapon = (subclass: number): Item => ({ id: 100 + subclass, class: 2, subclass, stats: {} }) as unknown as Item
const sword = weapon(7)
const mace = weapon(4)
const shield = { id: 200, class: 4, subclass: 6, stats: {} } as unknown as Item

describe('consumables', () => {
  it('takes a flask in place of both elixirs, and an elixir in place of a flask', () => {
    const elixirs = chooseConsumable(chooseConsumable({ food: 4 }, 'battle', 2), 'guardian', 3)
    expect(elixirs).toEqual({ food: 4, battle: 2, guardian: 3 })
    const flasked = chooseConsumable(elixirs, 'flask', 1)
    expect(flasked).toEqual({ food: 4, flask: 1 })
    expect(chooseConsumable(flasked, 'guardian', 3)).toEqual({ food: 4, guardian: 3 })
    expect(chooseConsumable(flasked, 'food', undefined)).toEqual({ flask: 1 })
  })

  it('puts oils and stones only on a weapon they go on, for the classes that can use them', () => {
    const hands = new Map([
      ['mainHand', sword],
      ['offHand', shield],
    ])
    expect(consumableFits(stone, 'mainHand', 1, hands)).toBe(true)
    expect(consumableFits(stone, 'mainHand', 1, new Map([['mainHand', mace]]))).toBe(false)
    expect(consumableFits(oil, 'offHand', 1, hands)).toBe(false)
    expect(consumableFits(oil, 'offHand', 1, new Map())).toBe(false)
    expect(consumableFits(spellstone, 'mainHand', 1, hands)).toBe(false)
    expect(consumableFits(spellstone, 'mainHand', 9, hands)).toBe(true)
    // Each kind in its own slot.
    expect(consumableFits(battle, 'guardian', 1, hands)).toBe(false)
    expect(consumableFits(food, 'food', 1, hands)).toBe(true)
  })

  it('puts on the ranged weapon only a coating that names its kind', () => {
    // Bows, guns and crossbows (subclasses 2, 3 and 18), as the Ranger's Burning Toxin.
    const toxin = consumable(9, 'weapon', { weapons: (1 << 2) | (1 << 3) | (1 << 7) | (1 << 18) })
    const bow = new Map([['ranged', weapon(2)]])
    expect(consumableFits(toxin, 'ranged', 1, bow)).toBe(true)
    expect(consumableFits(toxin, 'ranged', 1, new Map([['ranged', weapon(19)]]))).toBe(false)
    expect(consumableFits(toxin, 'ranged', 1, new Map())).toBe(false)
    // A sword-only stone, and an oil that names no weapons, stay off it.
    expect(consumableFits(stone, 'ranged', 1, bow)).toBe(false)
    expect(consumableFits(oil, 'ranged', 1, bow)).toBe(false)
    expect(consumableFits(oil, 'mainHand', 1, new Map([['mainHand', weapon(2)]]))).toBe(true)
    expect([...activeConsumables({ ranged: 9 }, new Map([[9, toxin]]), 1, bow).keys()]).toEqual(['ranged'])
  })

  it('counts what fits, the flask over any elixirs beside it, under Consumables', () => {
    const equipped = new Map([['mainHand', mace]])
    const active = activeConsumables(
      { flask: 1, battle: 2, food: 4, mainHand: 5, offHand: 6, guardian: 999 },
      byId,
      1,
      equipped,
    )
    expect([...active.keys()]).toEqual(['flask', 'food'])
    expect(consumableStatEffects(active)).toEqual([
      { target: 'spellPower', value: 60, source: CONSUMABLES },
      { target: 'stamina', value: 12, source: CONSUMABLES },
    ])
    expect(activeConsumables(undefined, byId, 1, equipped).size).toBe(0)
  })

  it('scores by flat stats, leaving out what counts only for one school', () => {
    const fire = consumable(8, 'battleElixir', {
      effects: [{ target: 'spellPower', value: 40, notCounted: 'school' }, { target: 'fireResistance', value: 10 }],
    })
    expect(consumableStats(fire)).toEqual({ stats: {}, resistances: { fire: 10 } })
    expect(consumableScore(battle, { agility: 1, crit: 0.5 })).toBe(30)
    expect(consumableScore(fire, { spellPower: 1 })).toBe(0)
  })

  it('round-trips through a share link, trimming empty slots at the end', () => {
    const choices = { battle: 9206, food: 13931, mainHand: 20750 }
    expect(serializeConsumables(choices)).toBe('.9206..13931.20750')
    expect(parseConsumables('.9206..13931.20750')).toEqual(choices)
    expect(serializeConsumables({ flask: 13512 })).toBe('13512')
    expect(serializeConsumables({ mainHand: 1041702, ranged: 1041700 })).toBe('....1041702..1041700')
    expect(parseConsumables('....1041702..1041700')).toEqual({ mainHand: 1041702, ranged: 1041700 })
    expect(parseConsumables('x.-3.1.5')).toEqual({ guardian: 1, food: 5 })
    expect(parseConsumables('')).toBeUndefined()
    expect(parseConsumables(null)).toBeUndefined()
  })

  it('cleans stored choices', () => {
    expect(cleanConsumables({ flask: 13512, battle: 1.5, food: -2, ring: 3, guardian: '9' })).toEqual({ flask: 13512 })
    expect(cleanConsumables({ food: 0 })).toBeUndefined()
    expect(cleanConsumables(null)).toBeUndefined()
    expect(cleanConsumables([3])).toBeUndefined()
  })
})
