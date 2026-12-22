import { describe, expect, it } from 'vitest'
import type { ClassInfo, Consumable, Item } from '../../coac-spellbook/schema/schema.ts'
import { gameConditionals, gameConsumables, parseGameState, type GameState } from './fromGame.ts'

const state = (auras: number[], extra: Partial<GameState> = {}): GameState => ({ auras: new Set(auras), weaponEnchants: {}, ...extra })

describe("a link's game state", () => {
  it('reads the buffs, form and weapon enchants', () => {
    const params = new URLSearchParams('a=17628.25661.x.0&f=5&wm=Brilliant%20Wizard%20Oil&wo=')
    expect(parseGameState(params)).toEqual({ auras: new Set([17628, 25661]), form: 5, weaponEnchants: { mainHand: 'Brilliant Wizard Oil' } })
  })

  it('has none in a link from an older add-on', () => {
    expect(parseGameState(new URLSearchParams('c=1&src=addon'))).toBeUndefined()
    // Exported with no buffs up: a state, empty.
    expect(parseGameState(new URLSearchParams('a='))).toEqual({ auras: new Set(), weaponEnchants: {} })
    expect(parseGameState(new URLSearchParams('a=&wr=Burning%20Toxin'))?.weaponEnchants).toEqual({ ranged: 'Burning Toxin' })
  })
})

describe('conditionals up in the game', () => {
  const cls = {
    id: 1,
    talents: [
      { id: 40, name: 'Roar', ranks: [{ spell: 40, text: '', effects: [{ target: 'health', value: 10, notCounted: 'active', aura: 400 }] }] },
      { id: 45, name: 'Parry Dance', ranks: [{ spell: 45, text: '', effects: [{ target: 'parry', value: 15, notCounted: 'proc', aura: 450 }] }] },
      // Cat (1) and bear (5) forms.
      { id: 46, name: 'Feral', ranks: [{ spell: 46, text: '', effects: [{ target: 'critMelee', value: 5, notCounted: 'form', forms: 0x11 }] }] },
      // A track's buff alone in its tier, and the other tier's options.
      { id: 42, name: 'Growth', spec: 7, choiceGroup: 5, level: 10, ranks: [{ spell: 42, text: '', effects: [{ target: 'spirit', value: 20, notCounted: 'active', aura: 420 }] }] },
    ],
    buffs: [
      { id: 10, spell: 11, name: 'Shout', groups: [7], effects: [], auras: [12] },
      { id: 20, spell: 20, name: 'Stance', stance: true, groups: [8], effects: [] },
      { id: 21, spell: 21, name: 'Other stance', stance: true, groups: [8], effects: [] },
    ],
  } as unknown as ClassInfo
  const learned = { 40: 1, 45: 1, 46: 1 }

  it('switches on the class buffs by any rank or Greater copy, one of a group', () => {
    expect(gameConditionals(cls, 7, {}, state([12, 21]))).toEqual({ '10s': 1, '21s': 1 })
    expect(gameConditionals(cls, 7, {}, state([11]))).toEqual({ '10s': 1 })
    expect(gameConditionals(cls, 7, { '20s': 1 }, state([21]))).toEqual({ '21s': 1 })
  })

  it("switches on the talents' cast buffs, procs' buffs and form bonuses", () => {
    expect(gameConditionals(cls, 7, learned, state([400, 450], { form: 5 }))).toEqual({ ...learned, '40b': 1, '45b': 1, '46b': 1 })
    expect(gameConditionals(cls, 7, learned, state([], { form: 3 }))).toEqual(learned)
    // A track's buff is picked with it.
    expect(gameConditionals(cls, 7, {}, state([420]))).toEqual({ 42: 1, '42b': 1 })
  })

  it("leaves out a talent the character hasn't learned, and data without auras", () => {
    expect(gameConditionals(cls, 7, {}, state([400, 450]))).toEqual({})
    const old = { ...cls, buffs: [{ id: 10, spell: 11, name: 'Shout', effects: [] }] } as unknown as ClassInfo
    expect(gameConditionals(old, 7, {}, state([12]))).toEqual({})
  })
})

describe('consumables up in the game', () => {
  const consumable = (id: number, kind: Consumable['kind'], extra: Partial<Consumable> = {}): Consumable =>
    ({ id, name: `Consumable ${id}`, quality: 1, kind, text: '', effects: [], sources: [], phase: 1, ...extra }) as Consumable
  const all = [
    consumable(1, 'flask', { buff: 100 }),
    consumable(2, 'battleElixir', { buff: 200 }),
    consumable(3, 'guardianElixir', { buff: 300 }),
    // Two foods with one Well Fed; the first for warlocks only.
    consumable(4, 'food', { buff: 400, classMask: 1 << 8 }),
    consumable(5, 'food', { buff: 400 }),
    consumable(6, 'weapon', { name: 'Brilliant Wizard Oil', enchantmentName: 'Brilliant Wizard Oil' }),
    consumable(7, 'weapon', { name: 'Sharpening Stone', weapons: 1 << 7 }),
    consumable(8, 'weapon', { name: 'Burning Toxin', enchantmentName: 'Burning Toxin', weapons: (1 << 2) | (1 << 7) }),
  ]
  const staff = { id: 900, class: 2, subclass: 10 } as unknown as Item
  const sword = { id: 901, class: 2, subclass: 7 } as unknown as Item
  const equipped = new Map([
    ['mainHand', staff],
    ['offHand', sword],
  ])

  it('picks the flask, elixirs and food by their buff, and oils by their name on the weapon', () => {
    const up = state([200, 300, 400], { weaponEnchants: { mainHand: 'brilliant wizard oil', offHand: 'Sharpening Stone' } })
    expect(gameConsumables(all, 1, equipped, up)).toEqual({ battle: 2, guardian: 3, food: 5, mainHand: 6, offHand: 7 })
    expect(gameConsumables(all, 9, equipped, state([400]))).toEqual({ food: 4 })
  })

  it('takes a flask over elixirs, and leaves out an oil that does not fit', () => {
    expect(gameConsumables(all, 1, equipped, state([100, 200]))).toEqual({ flask: 1 })
    const stoneOnStaff = state([], { weaponEnchants: { mainHand: 'Sharpening Stone' } })
    expect(gameConsumables(all, 1, equipped, stoneOnStaff)).toEqual({})
  })

  it('reads a coating on the ranged weapon', () => {
    const bow = { id: 902, class: 2, subclass: 2 } as unknown as Item
    const coated = state([], { weaponEnchants: { ranged: 'Burning Toxin' } })
    expect(gameConsumables(all, 1, new Map([['ranged', bow]]), coated)).toEqual({ ranged: 8 })
    // An oil that names no weapons stays off it, as in the planner.
    const oiled = state([], { weaponEnchants: { ranged: 'Brilliant Wizard Oil' } })
    expect(gameConsumables(all, 1, new Map([['ranged', bow]]), oiled)).toEqual({})
  })
})
