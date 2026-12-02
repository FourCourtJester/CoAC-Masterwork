import { describe, expect, it } from 'vitest'
import type { ClassInfo, Item, RaceInfo, TalentEffect } from '../data/schema.ts'
import { statTotals } from './totals.ts'

const item = (id: number, extra: Partial<Item> = {}): Item =>
  ({ id, inventoryType: 1, stats: {}, allowableClass: -1, allowableRace: -1, ...extra }) as Item

const human: RaceInfo = { id: 1, name: 'Human', stats: { strength: 0, agility: 0, stamina: 0, intellect: 0, spirit: 0 } }

/** A Primalist-like class: follows the druid, uses mana, parries but doesn't block. */
const primalist: ClassInfo = {
  id: 31,
  name: 'Primalist',
  power: 0,
  fallback: 11,
  races: [1],
  base: { health: 1000, mana: 500, strength: 100, agility: 80, stamina: 90, intellect: 70, spirit: 60 },
  proficiency: { armor: [], weapons: [], dualWield: false, canParry: true, canBlock: false },
  ratings: { critMelee: 14, critRanged: 14, dodge: 13.8, parry: 13.8, defense: 1.5 },
  crit: { melee: { base: 3.0685, perPoint: 0.053445 }, spell: { base: 1.8, perPoint: 0.0167 } },
  regen: 0.009327,
}

const warrior: ClassInfo = {
  id: 1,
  name: 'Warrior',
  power: 1,
  races: [1],
  base: { health: 1689, mana: 0, strength: 120, agility: 80, stamina: 110, intellect: 30, spirit: 45 },
  proficiency: { armor: [], weapons: [], dualWield: true, canParry: true, canBlock: true },
}

describe('statTotals as the server works them out', () => {
  it('gives attack power, ranged attack power and armor by the class followed', () => {
    const t = statTotals(primalist, human, [item(1, { armor: 300, stats: { strength: 20, attackPower: 50 } })])
    // The druid's: Strength × 2 − 20, plus gear; ranged is Agility − 10, plus gear's attack power.
    expect(t.attackPower).toBe(120 * 2 - 20 + 50)
    expect(t.rangedAttackPower).toBe(80 - 10 + 50)
    expect(t.armor).toBe(300 + 80 * 2)
    expect(t.parts.attackPower).toEqual([
      { label: 'Base', value: -20 },
      { label: 'Strength', value: 240 },
      { label: 'Gear', value: 50 },
    ])
    // The warrior's: level × 3 + Strength × 2 − 20; ranged level + Agility − 10.
    const w = statTotals(warrior, human, [], [], 60)
    expect(w.attackPower).toBe(180 + 240 - 20)
    expect(w.rangedAttackPower).toBe(60 + 80 - 10)
  })

  it('works out crit, dodge and parry, and leaves out block for classes without it', () => {
    const t = statTotals(primalist, human, [item(1, { stats: { critRating: 28 } })])
    expect(t.critMelee).toBeCloseTo(3.0685 + 80 * 0.053445 + 2)
    // Druid dodge: base 5.6097%, Agility at twice its crit, base Agility undiminished.
    const perPoint = (0.053445 * 2) / 1.15
    expect(t.dodge).toBeCloseTo(5.6097 + 80 * perPoint)
    expect(t.parry).toBe(5)
    expect(t.block).toBeUndefined()
    expect(t.blockValue).toBe(0)
    // Bonus Agility is diminished.
    const more = statTotals(primalist, human, [item(1, { stats: { agility: 100 } })])
    const dim = 100 * perPoint
    expect(more.dodge).toBeCloseTo(5.6097 + 80 * perPoint + (dim * 116.890707) / (dim + 116.890707 * 0.972))
  })

  it('multiplies percentages and takes shares of other stats', () => {
    const effects: TalentEffect[] = [
      { target: 'stamina', value: 10, percent: true },
      { target: 'stamina', value: 10, percent: true },
      { target: 'attackPower', value: 50, from: 'agility' },
      { target: 'spellPower', value: 25, from: 'intellect' },
      { target: 'strength', value: 10, from: 'stamina' },
    ]
    const t = statTotals(primalist, human, [], effects)
    expect(t.primary.stamina).toBe(Math.trunc(90 * 1.21))
    // Strength gains 10% of the Stamina above.
    expect(t.primary.strength).toBe(Math.trunc(100 + 10.8))
    expect(t.attackPower).toBe(110 * 2 - 20 + 40)
    expect(t.spellPower).toBe(Math.trunc(70 * 0.25))
    expect(t.gives.agility).toContainEqual({ label: 'Attack Power', value: 40 })
  })

  it('counts Body Builder only while Strength is below unbuffed Agility', () => {
    const bodyBuilder: TalentEffect = { target: 'attackPower', value: 100, from: 'agility', special: 'bodyBuilder' }
    expect(statTotals(primalist, human, [], [bodyBuilder]).attackPower).toBe(180)
    const agile = statTotals(primalist, human, [item(1, { stats: { agility: 40 } })], [bodyBuilder])
    expect(agile.attackPower).toBe(180 + 120)
  })

  it('counts the racials the class has', () => {
    const race: RaceInfo = {
      ...human,
      traits: [
        { spell: 1, name: 'Hardy', text: '', effects: [{ target: 'stamina', value: 5, percent: true }] },
        { spell: 2, name: 'Warrior only', text: '', effects: [{ target: 'strength', value: 50 }], classMask: 1 },
      ],
    }
    const t = statTotals(primalist, race, [])
    expect(t.primary.stamina).toBe(Math.trunc(90 * 1.05))
    expect(t.primary.strength).toBe(100)
    expect(t.parts.stamina).toContainEqual({ label: 'Racials', value: 4 })
    expect(statTotals(warrior, race, []).primary.strength).toBe(170)
  })

  it('regenerates mana from Spirit while not casting, and a share while casting', () => {
    const t = statTotals(primalist, human, [item(1, { stats: { manaRegen: 10 } })], [{ target: 'manaRegenCasting', value: 30 }])
    const spirit = Math.sqrt(70) * 60 * 0.009327 * 5
    expect(t.manaRegen?.notCasting).toBeCloseTo(10 + spirit)
    expect(t.manaRegen?.casting).toBeCloseTo(10 + spirit * 0.3)
    expect(statTotals(warrior, human, []).manaRegen).toBeUndefined()
  })

  it('blocks only for classes that can wear shields', () => {
    const shieldless = { ...warrior, proficiency: { ...warrior.proficiency!, armor: [1, 2, 3, 4] } }
    const t = statTotals(shieldless, human, [])
    expect(t.block).toBeUndefined()
    expect(t.blockValue).toBe(0)
    expect(t.cannot).toEqual({ block: true })
    const shielded = statTotals({ ...warrior, proficiency: { ...warrior.proficiency!, armor: [1, 2, 3, 4, 6] } }, human, [])
    expect(shielded.block).toBe(5)
    expect(shielded.blockValue).toBe(Math.trunc(120 * 0.5 - 10))
  })
})
