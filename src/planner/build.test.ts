import { describe, expect, it } from 'vitest'
import type { ClassInfo, Item } from '../data/schema.ts'
import { canUse, equip, maskAllows, parseBuild, serializeBuild, statTotals } from './build.ts'

const item = (id: number, inventoryType: number, extra: Partial<Item> = {}): Item =>
  ({ id, inventoryType, stats: {}, allowableClass: -1, allowableRace: -1, ...extra }) as Item

describe('builds in the URL', () => {
  it('round-trips class, race and gear, ignoring junk', () => {
    const p = new URLSearchParams('c=12&r=1&head=100&finger2=7&bogus=3&neck=abc')
    const build = parseBuild(p)
    expect(build).toEqual({ classId: 12, raceId: 1, gear: { head: 100, finger2: 7 } })
    expect(serializeBuild(build).toString()).toBe('c=12&r=1&head=100&finger2=7')
  })
})

describe('equip', () => {
  const sword = item(1, 13)
  const greatsword = item(2, 17)
  const shield = item(3, 14)
  const byId = new Map([sword, greatsword, shield].map((i) => [i.id, i]))

  it('empties the off hand for a two-handed weapon, and the reverse', () => {
    let b = equip({ gear: {} }, 'offHand', shield, byId)
    b = equip(b, 'mainHand', greatsword, byId)
    expect(b.gear).toEqual({ mainHand: 2 })
    b = equip(b, 'offHand', shield, byId)
    expect(b.gear).toEqual({ offHand: 3 })
    b = equip(b, 'mainHand', sword, byId)
    expect(b.gear).toEqual({ offHand: 3, mainHand: 1 })
    expect(equip(b, 'offHand', undefined, byId).gear).toEqual({ mainHand: 1 })
  })
})

describe('class and race restrictions', () => {
  it('reads masks, including negative ones for the custom classes', () => {
    expect(maskAllows(-1, 30)).toBe(true)
    expect(maskAllows(1 << 11, 12)).toBe(true) // Barbarian only
    expect(maskAllows(1 << 11, 1)).toBe(false)
    expect(maskAllows(-1520, 12)).toBe(true) // every bit except some standard classes
    expect(maskAllows(-1520, 5)).toBe(true) // -1520 is ~1519: Priest stays, Warrior doesn't
    expect(maskAllows(-1520, 1)).toBe(false)
    expect(canUse(item(1, 1, { allowableClass: 1 }), 2)).toBe(false)
    expect(canUse(item(1, 1, { allowableRace: 2 }), undefined, 2)).toBe(true)
  })
})

describe('statTotals', () => {
  const warrior: ClassInfo = {
    id: 1,
    name: 'Warrior',
    power: 1,
    races: [1],
    base: { health: 1689, mana: 0, strength: 120, agility: 80, stamina: 110, intellect: 30, spirit: 45 },
  }
  const orc = { id: 2, name: 'Orc', stats: { strength: 3, agility: -3, stamina: 1, intellect: -3, spirit: 2 } }

  it('adds base, race and gear stats, and derives health, mana and armor', () => {
    const t = statTotals(warrior, orc, [
      item(1, 1, { armor: 500, stats: { stamina: 20, strength: 10, critMeleeRating: 14 }, resistances: { fire: 10 } }),
      item(2, 7, { armor: 300, stats: { stamina: 9, health: 50 } }),
    ])
    expect(t.primary).toEqual({ strength: 133, agility: 77, stamina: 140, intellect: 27, spirit: 47 })
    // 1689 + 20 + (140 - 20) * 10 + 50
    expect(t.health).toBe(2959)
    expect(t.mana).toBe(0)
    expect(t.armor).toBe(800 + 77 * 2)
    expect(t.resistances).toEqual({ fire: 10 })
    expect(t.other).toEqual({ critMeleeRating: 14 })
  })
})
