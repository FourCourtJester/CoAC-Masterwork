import { describe, expect, it } from 'vitest'
import type { ClassInfo, Item } from '../../coac-spellbook/schema/schema.ts'
import { HANDS } from '../data/labels.ts'
import { canUse, equip, GEAR_SLOTS, linkIds, maskAllows, parseBuild, serializeBuild, statTotals } from './build.ts'
import type { RollIds } from './rolls.ts'

const item = (id: number, inventoryType: number, extra: Partial<Item> = {}): Item =>
  ({ id, inventoryType, stats: {}, allowableClass: -1, allowableRace: -1, ...extra }) as Item

describe('builds in the URL', () => {
  // Item 300 rolls "of the Bear" as versions 1095 and 1100, "of the Tiger" as 1200.
  const rollIds: RollIds = {
    idOf: (item, suffix) => (item === 300 ? { 'of the Bear': 1095, 'of the Tiger': 1200 }[suffix] : undefined),
    suffixOf: (item, roll) => (item === 300 ? { 1095: 'of the Bear', 1100: 'of the Bear', 1200: 'of the Tiger' }[roll] : undefined),
  }
  const linked = (text: string) => parseBuild(new URLSearchParams(text), rollIds)

  it('writes gear in sheet order, with rolls and enchants, and reads it back', () => {
    const build = {
      classId: 12,
      raceId: 1,
      gear: { head: 100, shoulder: 300, finger2: 7 },
      rolls: { shoulder: 'of the Bear' },
      enchants: { head: 22844, shoulder: 2606 },
    }
    const text = serializeBuild(build, rollIds)
    expect(text).toBe('c=12&r=1&g=100+22844..300-1095+2606.........7')
    expect(linked(text)).toEqual(build)
  })

  it('reads a roll by any of its versions, and the + a link turns into a space', () => {
    expect(linked('g=..300-1100 2606')).toEqual({ gear: { shoulder: 300 }, rolls: { shoulder: 'of the Bear' }, enchants: { shoulder: 2606 } })
  })

  it('ends with the data version it was made with, which reading ignores', () => {
    const build = { classId: 12, gear: { head: 100 } }
    const text = serializeBuild(build, undefined, 'ac842f3ea785ec6e')
    expect(text).toBe('c=12&g=100&v=ac842f3ea785ec6e')
    expect(linked(text)).toEqual(build)
  })

  it('carries the character name', () => {
    const build = { name: 'Grom & Co', classId: 12, gear: {} }
    const text = serializeBuild(build)
    expect(text).toBe('n=Grom%20%26%20Co&c=12')
    expect(linked(text)).toEqual(build)
    expect(linked(`n=${'x'.repeat(40)}`).name).toHaveLength(40)
    expect(linked('n=%20%20&c=12')).toEqual({ classId: 12, gear: {} })
  })

  it('carries the description beside the name, up to 80 characters', () => {
    const build = { name: 'Grom', description: 'ZG set & more hit', classId: 12, gear: {} }
    const text = serializeBuild(build)
    expect(text).toBe('n=Grom&d=ZG%20set%20%26%20more%20hit&c=12')
    expect(linked(text)).toEqual(build)
    expect(serializeBuild({ description: `${'x'.repeat(79)} y`, gear: {} })).toBe(`d=${'x'.repeat(79)}`)
    expect(linked(`d=%20${'x'.repeat(100)}`).description).toHaveLength(80)
    expect(linked('d=%20%20&c=12')).toEqual({ classId: 12, gear: {} })
  })

  it('carries the character ID first, and drops one that isn\'t an ID', () => {
    const build = { id: 'cmj3k2x9ab12', name: 'Grom', description: 'ZG set', classId: 12, gear: {} }
    const text = serializeBuild(build)
    expect(text).toBe('i=cmj3k2x9ab12&n=Grom&d=ZG%20set&c=12')
    expect(linked(text)).toEqual(build)
    expect(linked('i=%3Cscript%3E&c=12')).toEqual({ classId: 12, gear: {} })
    expect(serializeBuild({ id: 'a b', gear: {} })).toBe('')
  })

  it('carries consumables in slot order', () => {
    const build = { classId: 12, gear: { head: 100 }, consumables: { flask: 13512, food: 13931 } }
    const text = serializeBuild(build)
    expect(text).toBe('c=12&g=100&k=13512...13931')
    expect(linked(text)).toEqual(build)
    expect(linked('k=..')).toEqual({ gear: {} })
  })

  it('names a roll the data has no ID for', () => {
    const build = { gear: { head: 5 }, rolls: { head: 'of the Owl' } }
    const text = serializeBuild(build, rollIds)
    expect(text).toBe('g=5&x=head~of%20the%20Owl')
    expect(linked(text)).toEqual(build)
  })

  it('ignores junk', () => {
    expect(linked('c=x&g=abc.0.300-999.7-+.12+x&x=bogus~of the Owl')).toEqual({ gear: { shoulder: 300 } })
  })

  it("reads the add-on's links: tokens for class and race, and enchants by the game's ID", () => {
    const fromGame = linkIds({
      characters: { classes: [{ id: 12, token: 'BARBARIAN' }] },
      // Two spells put on enchantment 1900: the lower ID is the one picked.
      enchants: [
        { id: 20034, enchantment: 1900, itemClass: 2 },
        { id: 13000, enchantment: 1900, itemClass: 2 },
        { id: 22844, enchantment: 2564, itemClass: 4 },
        { id: 2606, itemClass: 4 },
      ],
    })
    const read = (text: string) => parseBuild(new URLSearchParams(text), rollIds, fromGame)
    expect(read('n=Zo%C3%AB&c=BARBARIAN&r=NightElf&s=2&g=100*2564..300-1100*1900&src=addon')).toEqual({
      name: 'Zoë',
      classId: 12,
      raceId: 4,
      specId: 2,
      gear: { head: 100, shoulder: 300 },
      rolls: { shoulder: 'of the Bear' },
      enchants: { head: 22844, shoulder: 13000 },
    })
    // Tokens ignore case; an unknown token or enchantment is dropped, and so is a token without lookups.
    expect(read('c=barbarian&r=Scourge')).toMatchObject({ classId: 12, raceId: 5 })
    expect(read('c=PALADIN&r=Murloc&g=100*9999')).toEqual({ gear: { head: 100 } })
    expect(linked('c=BARBARIAN&r=Orc&g=100*2564')).toEqual({ gear: { head: 100 } })
    // One enchantment, a spell per slot: the one that fits the item, else the lowest.
    const items = new Map([
      [9, { class: 4, subclass: 4, inventoryType: 9 }],
      [10, { class: 4, subclass: 4, inventoryType: 10 }],
    ])
    const perSlot = linkIds(
      {
        enchants: [
          { id: 13939, enchantment: 927, itemClass: 4, inventoryTypeMask: 1 << 9 },
          { id: 20013, enchantment: 927, itemClass: 4, inventoryTypeMask: 1 << 10 },
        ],
      },
      items,
    )
    expect(perSlot.enchantOf(927, 10)).toBe(20013)
    expect(perSlot.enchantOf(927, 9)).toBe(13939)
    expect(perSlot.enchantOf(927)).toBe(13939)
    expect(perSlot.enchantOf(927, 404)).toBe(13939)
    // Numbers still work alongside the lookups.
    expect(read('c=12&r=2&g=100+22844')).toEqual({ classId: 12, raceId: 2, gear: { head: 100 }, enchants: { head: 22844 } })
  })

  it('still opens links from before the shorter format', () => {
    const p = new URLSearchParams('c=12&r=1&head=100&finger2=7&bogus=3&neck=abc&x=head~of the Owl')
    expect(parseBuild(p)).toEqual({ classId: 12, raceId: 1, gear: { head: 100, finger2: 7 }, rolls: { head: 'of the Owl' } })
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

  it('reads enchants from older links', () => {
    const p = new URLSearchParams('head=100&e=head~22844;bogus~1;wrist~x')
    expect(parseBuild(p).enchants).toEqual({ head: 22844 })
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

  it('takes the weapons and armor talents teach, and keeps relics to classes with their proficiency', () => {
    const mace2h = item(10, 17, { class: 2, subclass: 5 })
    expect(canUse(mace2h, 18, 1, barbarian, 'mainHand')).toBe(false)
    expect(canUse(mace2h, 18, 1, barbarian, 'mainHand', { weapons: [5] })).toBe(true)
    expect(canUse(shield, 12, 1, barbarian, 'offHand', { armor: [6] })).toBe(true)
    for (const subclass of [7, 8, 9, 10]) {
      const relic = item(11, 28, { class: 4, subclass })
      expect(canUse(relic, 31, 1, barbarian, 'ranged')).toBe(false)
      expect(canUse(relic, 31, 1, { ...barbarian, armor: [1, 2, subclass] }, 'ranged')).toBe(true)
    }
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
