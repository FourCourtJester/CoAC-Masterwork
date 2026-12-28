import { describe, expect, it } from 'vitest'
import type { Enchant, Item } from '../../coac-spellbook/schema/schema.ts'
import {
  appliedEnchants,
  byEnchantRank,
  cleanEnchants,
  displayEnchant,
  enchantFits,
  enchantItem,
  enchantShort,
  enchantSlots,
} from './enchants.ts'
import { enchantsFor } from './EnchantPicker.tsx'
import { itemScore } from './statLines.ts'

const enchant = (id: number, extra: Partial<Enchant>): Enchant => ({
  id,
  name: `Enchant ${id}`,
  text: '',
  itemClass: 4,
  stats: {},
  sources: [],
  phase: 1,
  ...extra,
})
const item = (id: number, cls: number, subclass: number, inventoryType: number): Item =>
  ({ id, class: cls, subclass, inventoryType, stats: {}, allowableClass: -1, allowableRace: -1 }) as Item

// Masks as the client has them.
const bracer = enchant(1, { inventoryTypeMask: 1 << 9, stats: { strength: 9 } })
const chest = enchant(2, { inventoryTypeMask: (1 << 5) | (1 << 20), stats: { stamina: 4 } })
const armorKit = enchant(3, { subclassMask: 0x1e, inventoryTypeMask: 0x1005a0, armor: 24 })
const shield = enchant(4, { subclassMask: 1 << 6, stats: { stamina: 7 } })
const twoHand = enchant(5, { itemClass: 2, subclassMask: 0x562, stats: { agility: 25 } })
const weapon = enchant(6, { itemClass: 2, subclassMask: 0x2e5f3, stats: { strength: 15 } })
const scope = enchant(7, { itemClass: 2, subclassMask: 0x4000c, partial: true })
// CoAC's High-Risk crafts: a belt buckle, a relic polish, a scope for any ranged weapon and a cloak
// lining whose mask also names the ranged and relic slots.
const buckle = enchant(8, { subclassMask: 30, inventoryTypeMask: 64, stats: { stamina: 6 } })
const polish = enchant(9, { subclassMask: 1920, inventoryTypeMask: 335544320, stats: { spellPower: 8 } })
const rangedScope = enchant(17, { itemClass: 2, subclassMask: 851980, inventoryTypeMask: 100696064 })
const lining = enchant(18, { subclassMask: 3, inventoryTypeMask: 335609856, stats: { strength: 5 } })

const wrist = item(10, 4, 4, 9)
const robe = item(11, 4, 1, 20)
const towershield = item(12, 4, 6, 14)
const greatsword = item(13, 2, 8, 17)
const dagger = item(14, 2, 15, 13)
const bow = item(15, 2, 2, 15)
const ring = item(16, 4, 0, 11)

describe('enchantFits', () => {
  it('matches the item class, subclass and slot', () => {
    expect(enchantFits(bracer, wrist)).toBe(true)
    expect(enchantFits(bracer, robe)).toBe(false)
    expect(enchantFits(chest, robe)).toBe(true)
    expect(enchantFits(armorKit, robe)).toBe(true) // cloth robe
    expect(enchantFits(armorKit, wrist)).toBe(false)
    expect(enchantFits(shield, towershield)).toBe(true)
    expect(enchantFits(shield, ring)).toBe(false)
    expect(enchantFits(twoHand, greatsword)).toBe(true)
    expect(enchantFits(twoHand, dagger)).toBe(false)
    expect(enchantFits(weapon, dagger)).toBe(true)
    expect(enchantFits(scope, bow)).toBe(true)
    expect(enchantFits(scope, greatsword)).toBe(false)
    expect(enchantFits(buckle, item(19, 4, 4, 6))).toBe(true) // plate belt
    expect(enchantFits(buckle, wrist)).toBe(false)
    expect(enchantFits(polish, item(20, 4, 7, 28))).toBe(true) // libram
    expect(enchantFits(rangedScope, item(21, 2, 19, 26))).toBe(true) // wand
    expect(enchantFits(lining, item(22, 4, 1, 16))).toBe(true) // cloak
    expect(enchantFits(lining, item(23, 4, 8, 28))).toBe(false) // idol
  })
})

describe('enchantSlots', () => {
  it('names the slots players know', () => {
    expect(enchantSlots(bracer)).toEqual(['Wrist'])
    expect(enchantSlots(chest)).toEqual(['Chest'])
    expect(enchantSlots(armorKit)).toEqual(['Chest', 'Hands', 'Legs', 'Feet'])
    expect(enchantSlots(shield)).toEqual(['Shield'])
    expect(enchantSlots(twoHand)).toEqual(['Two-Hand'])
    expect(enchantSlots(weapon)).toEqual(['Weapon'])
    expect(enchantSlots(scope)).toEqual(['Ranged'])
    expect(enchantSlots(buckle)).toEqual(['Waist'])
    expect(enchantSlots(polish)).toEqual(['Relic'])
    expect(enchantSlots(rangedScope)).toEqual(['Ranged'])
    expect(enchantSlots(lining)).toEqual(['Back'])
  })
})

describe('enchants in the totals', () => {
  it('counts only enchants the slot item can take', () => {
    const equipped = new Map([
      ['wrist', wrist],
      ['chest', robe],
    ])
    const byId = new Map([bracer, chest].map((e) => [e.id, e]))
    const applied = appliedEnchants({ wrist: 1, chest: 1, head: 2 }, equipped, byId)
    expect([...applied]).toEqual([['wrist', bracer]])
  })

  it('makes an item of the stats that never counts as a weapon', () => {
    const pseudo = enchantItem(armorKit)
    expect(pseudo).toMatchObject({ id: -3, class: -1, inventoryType: 0, armor: 24 })
    expect(itemScore(enchantItem(bracer), { strength: 2 })).toBe(18)
  })

  it('lists the enchants for an item, best first by weights', () => {
    const all = [bracer, chest, armorKit, twoHand, weapon]
    expect(enchantsFor(greatsword, all, { strength: 1, agility: 1 }).map((e) => e.id)).toEqual([5, 6])
    expect(enchantsFor(greatsword, all, { strength: 1 }).map((e) => e.id)).toEqual([6, 5])
  })

  it('lists the highest recipe skill first when nothing else sorts them', () => {
    const crafted = (id: number, name: string, skillRank: number) =>
      enchant(id, { name, sources: [{ type: 'crafted', maps: [], profession: 'Enchanting', skillRank }] })
    const list = [crafted(1, 'B', 250), enchant(2, { name: 'Quest' }), crafted(3, 'A', 300), crafted(4, 'C', 300), enchant(5, { name: 'Ring', requiredSkill: { profession: 'Enchanting', rank: 360 } })]
    expect([...list].sort(byEnchantRank).map((e) => e.id)).toEqual([5, 3, 4, 1, 2])
    // Without weights, the picker lists them the same way.
    const ranked = (e: Enchant, skillRank: number): Enchant => ({ ...e, sources: [{ type: 'crafted', maps: [], skillRank }] })
    expect(enchantsFor(greatsword, [ranked(twoHand, 100), ranked(weapon, 300)]).map((e) => e.id)).toEqual([6, 5])
  })
})

describe('enchants in saves', () => {
  it('drops junk', () => {
    const slots = new Set(['wrist', 'back'])
    expect(cleanEnchants({ wrist: 20010, back: 'x', head: 3 }, slots)).toEqual({ wrist: 20010 })
    expect(cleanEnchants(null, slots)).toBeUndefined()
  })
})

describe('enchantShort', () => {
  it('shortens stat enchants like the item stats', () => {
    expect(enchantShort(enchant(20, { text: '+9 Strength', stats: { strength: 9 } }))).toBe('9 Str')
    expect(enchantShort(enchant(21, { text: '+8 Fire Resistance', resistances: { fire: 8 } }))).toBe('8 Fire Res')
  })

  it('names an enchant that raises every primary stat alike "+N Stats"', () => {
    const all = { strength: 4, agility: 4, stamina: 4, intellect: 4, spirit: 4 }
    expect(enchantShort(enchant(25, { text: '+4 All Stats', stats: all }))).toBe('+4 Stats')
    expect(enchantShort(enchant(26, { text: '', stats: { ...all, spirit: 3 } }))).not.toBe('+4 Stats')
    expect(enchantShort(enchant(27, { text: '', stats: { ...all, hitRating: 2 } }))).not.toContain('Stats')
  })

  it("keeps the enchant's own text when stats aren't all it does", () => {
    expect(enchantShort(enchant(22, { text: 'Crusader', partial: true }))).toBe('Crusader')
    expect(enchantShort(enchant(23, { text: '+30 Armor', armor: 30 }))).toBe('+30 Armor')
    expect(enchantShort(enchant(24, { text: 'Minor Speed' }))).toBe('Minor Speed')
  })
})

describe('displayEnchant', () => {
  it('drops the "Equip: " a few procs start with, and leaves the data as it was', () => {
    const focus = enchant(28, { text: "Equip: Ninja's Focus", partial: true })
    expect(displayEnchant(focus)).toEqual({ ...focus, text: "Ninja's Focus" })
    expect(focus.text).toBe("Equip: Ninja's Focus")
  })

  it('keeps any other text', () => {
    const crusader = enchant(29, { text: 'Crusader', partial: true })
    expect(displayEnchant(crusader)).toBe(crusader)
  })
})
