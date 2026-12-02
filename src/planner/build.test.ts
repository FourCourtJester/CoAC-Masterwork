import { describe, expect, it } from 'vitest'
import type { ClassInfo, Item } from '../data/schema.ts'
import { HANDS } from '../data/labels.ts'
import { canUse, equip, GEAR_SLOTS, maskAllows, parseBuild, serializeBuild, statTotals } from './build.ts'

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

  it('keeps both hands full when the character can wield two-handers together', () => {
    const axe = item(4, 17, { class: 2, subclass: 1 })
    const polearm = item(5, 17, { class: 2, subclass: 6 })
    const staff = item(6, 17, { class: 2, subclass: 10 })
    const mace = item(7, 17, { class: 2, subclass: 5 })
    const all = new Map([axe, polearm, staff, mace, shield].map((i) => [i.id, i]))
    const grip = { titanGrip: true }
    let b = equip({ gear: {} }, 'mainHand', axe, all, undefined, grip)
    b = equip(b, 'offHand', axe, all, undefined, grip)
    expect(b.gear).toEqual({ mainHand: 4, offHand: 4 })
    // A staff can't be gripped, nor a polearm without polearms.
    expect(equip(b, 'mainHand', staff, all, undefined, grip).gear).toEqual({ mainHand: 6 })
    expect(equip(b, 'mainHand', polearm, all, undefined, grip).gear).toEqual({ mainHand: 5 })
    expect(equip(b, 'mainHand', polearm, all, undefined, { titanGrip: true, polearms: true }).gear).toEqual({ mainHand: 5, offHand: 4 })
    // A shield beside a two-handed mace, for a character allowed that pairing only.
    b = equip({ gear: { mainHand: 7 } }, 'offHand', shield, all, undefined, { shield: 1 << 5 })
    expect(b.gear).toEqual({ mainHand: 7, offHand: 3 })
    expect(equip({ gear: { mainHand: 4 } }, 'offHand', shield, all, undefined, { shield: 1 << 5 }).gear).toEqual({ offHand: 3 })
  })

  it('keeps enchants with their slot, and drops those of emptied slots', () => {
    let b = equip({ gear: {}, enchants: { mainHand: 20034, offHand: 20016 } }, 'mainHand', sword, byId)
    b = equip(b, 'offHand', shield, byId)
    expect(b.enchants).toEqual({ mainHand: 20034, offHand: 20016 })
    b = equip(b, 'mainHand', greatsword, byId)
    expect(b.enchants).toEqual({ mainHand: 20034 })
    b = equip(b, 'mainHand', undefined, byId)
    expect(b.enchants).toBeUndefined()
  })

  it('shares enchants in the link', () => {
    const p = new URLSearchParams('head=100&e=head~22844;bogus~1;wrist~x')
    const build = parseBuild(p)
    expect(build.enchants).toEqual({ head: 22844 })
    expect(serializeBuild(build).get('e')).toBe('head~22844')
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

describe('proficiency', () => {
  const barbarian = { armor: [1, 2], weapons: [0, 1, 4, 15], dualWield: true }
  const sorcerer = { armor: [1], weapons: [10, 15, 19], dualWield: false }
  const plateHelm = item(1, 1, { class: 4, subclass: 4 })
  const leatherHelm = item(2, 1, { class: 4, subclass: 2 })
  const ring = item(3, 11, { class: 4, subclass: 0 })
  const dagger = item(4, 13, { class: 2, subclass: 15 })
  const shield = item(5, 14, { class: 4, subclass: 6 })
  const orb = item(6, 23, { class: 4, subclass: 0 })

  it('keeps armor and weapons to what the class can use', () => {
    expect(canUse(plateHelm, 12, 1, barbarian)).toBe(false)
    expect(canUse(leatherHelm, 12, 1, barbarian)).toBe(true)
    expect(canUse(ring, 12, 1, sorcerer)).toBe(true)
    expect(canUse(item(7, 17, { class: 2, subclass: 10 }), 12, 1, barbarian)).toBe(false) // a staff
    expect(canUse(shield, 12, 1, barbarian)).toBe(false)
  })

  it('needs Dual Wield for a weapon in the off hand, not for held items', () => {
    expect(canUse(dagger, 12, 1, barbarian, 'offHand')).toBe(true)
    expect(canUse(dagger, 16, 1, sorcerer, 'mainHand')).toBe(true)
    expect(canUse(dagger, 16, 1, sorcerer, 'offHand')).toBe(false)
    expect(canUse(orb, 16, 1, sorcerer, 'offHand')).toBe(true)
  })

  it('takes a two-hander in the off hand only with titan grip', () => {
    const greataxe = item(8, 17, { class: 2, subclass: 1 })
    const polearm = item(9, 17, { class: 2, subclass: 6 })
    const thane = { titanGrip: true }
    expect(canUse(greataxe, 12, 1, barbarian, 'offHand')).toBe(false)
    expect(canUse(greataxe, 12, 1, undefined, 'offHand')).toBe(false)
    expect(canUse(greataxe, 12, 1, barbarian, 'offHand', thane)).toBe(true)
    expect(canUse(greataxe, 12, 1, barbarian, 'mainHand')).toBe(true)
    const polearms = { ...barbarian, weapons: [...barbarian.weapons, 6] }
    expect(canUse(polearm, 12, 1, polearms, 'offHand', thane)).toBe(false)
    expect(canUse(polearm, 12, 1, polearms, 'offHand', { titanGrip: true, polearms: true })).toBe(true)
    // A talent's dual wield (Valkyr's Grip) stands in for the class's.
    expect(canUse(dagger, 16, 1, sorcerer, 'offHand', { dualWield: true })).toBe(true)
  })

  it('allows everything when the data has no proficiency', () => {
    expect(canUse(plateHelm, 12, 1, undefined)).toBe(true)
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

describe('the hand filter', () => {
  it('puts each kind of item the hands take under exactly one choice', () => {
    const hands = GEAR_SLOTS.filter((s) => s.key === 'mainHand' || s.key === 'offHand').flatMap((s) => s.inventoryTypes)
    for (const type of new Set(hands)) expect(HANDS.filter((h) => h.inventoryTypes.includes(type))).toHaveLength(1)
  })
})
