import { describe, expect, it } from 'vitest'
import type { ClassInfo, Item, RaceInfo, TalentEffect } from '../../coac-spellbook/schema/schema.ts'
import { CONSUMABLES, type SourcedEffect } from './talents.ts'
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

  it('rounds multiplied attack power to the nearest point, as the game shows it', () => {
    // 405 × 1.12 = 453.6: the character panel shows 454 (Boon of the Bear with Bountiful Boons).
    const boon: SourcedEffect[] = [{ target: 'attackPower', value: 12, percent: true }]
    const t = statTotals(warrior, human, [item(1, { stats: { attackPower: 5 } })], boon, 60)
    expect(t.attackPower).toBe(454)
  })

  it('counts consumables like talents, under a part of their own', () => {
    const buffs: SourcedEffect[] = [
      { target: 'strength', value: 25, source: CONSUMABLES },
      { target: 'attackPower', value: 70, source: CONSUMABLES },
      { target: 'hitRating', value: 10, source: CONSUMABLES },
      { target: 'attackPower', value: 30 },
    ]
    const t = statTotals(warrior, human, [item(1, { stats: { hitRating: 5 } })], buffs, 60)
    expect(t.primary.strength).toBe(145)
    expect(t.parts.strength).toContainEqual({ label: CONSUMABLES, value: 25 })
    expect(t.parts.attackPower).toContainEqual({ label: CONSUMABLES, value: 70 })
    expect(t.parts.attackPower).toContainEqual({ label: 'Talents', value: 30 })
    expect(t.other.hitRating).toBe(15)
    expect(t.fromConsumables.hitRating).toBe(10)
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
    // The game's sheet shows the plain sum; nothing to show without diminished sources.
    expect(more.sheet?.dodge).toBeCloseTo(5.6097 + 80 * perPoint + dim)
    expect(t.sheet).toBeUndefined()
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

  it("adds the class's adjustment for the race to the race's stats, stopping at zero", () => {
    const orc: RaceInfo = { id: 2, name: 'Orc', stats: { strength: 3, agility: -3, stamina: 1, intellect: -3, spirit: 2 } }
    const cls: ClassInfo = { ...primalist, raceStats: { 2: { strength: 4, intellect: -100 } } }
    const t = statTotals(cls, orc, [])
    expect(t.primary.strength).toBe(100 + 3 + 4)
    expect(t.primary.intellect).toBe(0)
    expect(t.primary.agility).toBe(80 - 3)
    expect(t.parts.strength).toContainEqual({ label: 'Race', value: 7 })
    // Another race has none.
    expect(statTotals(cls, human, []).primary.strength).toBe(100)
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
    expect(t.parts.stamina).toContainEqual({ label: 'Hardy (racial)', value: 4 })
    expect(statTotals(warrior, race, []).primary.strength).toBe(170)
  })

  it('counts a racial needing a weapon when one fits, and names each source', () => {
    const maces = (1 << 4) | (1 << 5)
    const race: RaceInfo = {
      ...human,
      traits: [
        { spell: 1, name: 'Mace Specialization', text: '', effects: [{ target: 'expertise', value: 3, weapons: maces }] },
        { spell: 2, name: 'Gun Specialization', text: '', effects: [{ target: 'critMelee', value: 1, weapons: 1 << 3 }] },
        { spell: 3, name: 'Heroic Presence', text: '', effects: [{ target: 'hitMelee', value: 1 }] },
      ],
    }
    const mace = item(1, { class: 2, subclass: 4, inventoryType: 13 })
    const gun = item(2, { class: 2, subclass: 3, inventoryType: 26 })
    const talents: TalentEffect[] = [{ target: 'hitMelee', value: 2 }]

    const bare = statTotals(warrior, race, [], talents)
    expect(bare.bonus.expertise).toBeUndefined()
    expect(bare.unheld.map((u) => [u.label, u.slot])).toEqual([
      ['Mace Specialization (racial)', 'mainHand'],
      ['Gun Specialization (racial)', 'ranged'],
    ])
    expect(bare.bonusParts.hitMelee).toEqual([
      { label: 'Talents', value: 2 },
      { label: 'Heroic Presence (racial)', value: 1 },
    ])
    expect(bare.bonus.hitMelee).toBe(3)

    const armed = statTotals(warrior, race, [mace, gun], talents, 60, { mainHand: mace, ranged: gun })
    expect(armed.bonus.expertise).toBe(3)
    expect(armed.bonusParts.expertise).toEqual([{ label: 'Mace Specialization (racial)', value: 3 }])
    expect(armed.bonus.critMelee).toBeUndefined()
    expect(armed.bonus.critRanged).toBe(1)
    expect(armed.unheld).toEqual([])
    // A gun in the main hand is no help.
    expect(statTotals(warrior, race, [], [], 60, { mainHand: gun }).bonus.critRanged).toBeUndefined()
  })

  it('counts a weapon training bonus in full while the weapon is held in either hand', () => {
    const talents: TalentEffect[] = [
      { target: 'hasteMelee', value: 2, held: 1 << 7 },
      { target: 'armorPenetration', value: 16, held: 1 << 4 },
    ]
    const sword = item(1, { class: 2, subclass: 7, inventoryType: 13 })
    const mace = item(2, { class: 2, subclass: 4, inventoryType: 13 })

    const bare = statTotals(warrior, human, [], talents)
    expect(bare.bonus.hasteMelee).toBeUndefined()
    expect(bare.bonus.armorPenetration).toBeUndefined()
    expect(bare.unheld.map((u) => [u.target, u.slot])).toEqual([
      ['hasteMelee', 'held'],
      ['armorPenetration', 'held'],
    ])

    // A sword in the off hand is enough for the haste; the mace gives the armor penetration.
    const armed = statTotals(warrior, human, [mace, sword], talents, 60, { mainHand: mace, offHand: sword })
    expect(armed.bonus.hasteMelee).toBeCloseTo(2)
    expect(armed.bonus.armorPenetration).toBe(16)
    expect(armed.unheld).toEqual([])
  })

  it('gives melee and ranged crit alike from a bonus needing no weapon', () => {
    const t = statTotals(primalist, human, [], [{ target: 'critMelee', value: 2 }])
    expect(t.critRanged).toBeCloseTo(t.critMelee!)
    expect(t.parts.critRanged).toContainEqual({ label: 'Talents', value: 2 })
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

describe('haste', () => {
  const haste = (value: number, source?: string): SourcedEffect => ({ target: 'hasteSpell', value, ...(source && { source }) }) as SourcedEffect

  it('multiplies its sources, as the server applies each one by itself', () => {
    const t = statTotals(primalist, human, [], [haste(10), haste(10, 'Boon of the Hawk')])
    expect(t.bonus.hasteSpell).toBeCloseTo(21)
    expect(t.bonusParts.hasteSpell).toEqual([
      { label: 'Talents', value: expect.closeTo(10) },
      { label: 'Boon of the Hawk', value: expect.closeTo(10) },
    ])
    // Two talents under one label multiply too.
    expect(statTotals(primalist, human, [], [haste(10), haste(10)]).bonusParts.hasteSpell).toEqual([{ label: 'Talents', value: expect.closeTo(21) }])
  })

  it('takes a slow as a longer cast time, not as haste taken away', () => {
    expect(statTotals(primalist, human, [], [haste(-10)]).bonus.hasteSpell).toBeCloseTo(-100 / 11)
    expect(statTotals(primalist, human, [], [haste(10), haste(-10)]).bonus.hasteSpell).toBeCloseTo(0)
  })
})

describe('stats from stats the server works out after the primary stats', () => {
  it('gives melee attack power from armor in whole points (Malignant Armor)', () => {
    // 1 attack power for every 3 armor: the server adds int(armor / 3) before the multiplier.
    const t = statTotals(warrior, human, [], [{ target: 'attackPower', value: 100 / 3, from: 'armor' }], 60)
    expect(t.armor).toBe(160)
    expect(t.attackPower).toBe(400 + 53)
    expect(t.parts.attackPower).toContainEqual(expect.objectContaining({ label: 'From Armor', value: 53 }))
    expect(t.rangedAttackPower).toBe(60 + 80 - 10)
  })

  it('gives Strength from block rating (Hellfire Resolve)', () => {
    const gear = [item(1, { stats: { blockRating: 41 } })]
    const t = statTotals(warrior, human, gear, [{ target: 'strength', value: 50, from: 'blockRating' }], 60)
    const plain = statTotals(warrior, human, gear, [], 60)
    expect(t.primary.strength - plain.primary.strength).toBe(20)
    expect(t.parts.strength).toContainEqual({ label: 'From other stats', value: 20 })
  })

  it('raises armor penetration rating by a percentage of itself, and gives Stamina from it before that (Spectre Strength, Dark Soul)', () => {
    const gear = [item(1, { stats: { armorPenetrationRating: 47 } })]
    const spectre: SourcedEffect = { target: 'armorPenetrationRating', value: 10, percent: true }
    const darkSoul = { target: 'stamina', value: 100, from: 'armorPenetrationRating' } as unknown as SourcedEffect
    const plain = statTotals(warrior, human, gear, [], 60)
    const t = statTotals(warrior, human, gear, [spectre, darkSoul], 60)
    expect(plain.other.armorPenetrationRating).toBe(47)
    expect(t.other.armorPenetrationRating).toBe(47 + 4)
    expect(t.primary.stamina - plain.primary.stamina).toBe(47)
    expect(t.parts.stamina).toContainEqual({ label: 'From other stats', value: 47 })
    expect(statTotals(warrior, human, [], [spectre, darkSoul], 60).other.armorPenetrationRating).toBeUndefined()
    // Behemoth's rating from Strength counts for both.
    const behemoth: SourcedEffect = { target: 'armorPenetrationRating', value: 10, from: 'strength' }
    const rating = 47 + Math.trunc(plain.primary.strength / 10)
    const all = statTotals(warrior, human, gear, [spectre, darkSoul, behemoth], 60)
    expect(all.primary.stamina - plain.primary.stamina).toBe(rating)
    expect(all.other.armorPenetrationRating).toBe(rating + Math.trunc(rating / 10))
    expect(all.health).toBeGreaterThan(plain.health)
  })

  it('gives crit rating from dodge and parry rating, and attack power from spell crit rating (Dreadful, Yogg-Saron)', () => {
    const gear = [item(1, { stats: { dodgeRating: 10, parryRating: 15, critRating: 4 } })]
    const effects: SourcedEffect[] = [
      { target: 'critRating', value: 100, from: 'dodgeParryRating' },
      { target: 'attackPower', value: 250, from: 'critSpellRating' },
    ]
    const t = statTotals(warrior, human, gear, effects, 60)
    expect(t.other.critRating).toBe(4 + 25)
    // 2.5 × 29 spell crit rating, Dreadful's included, in whole points.
    expect(t.attackPower).toBe(400 + 72)
  })

  it('gives spell power from attack power, for every school or for some on their own', () => {
    const all = statTotals(warrior, human, [], [{ target: 'spellPower', value: 10, from: 'attackPower' }], 60)
    expect(all.spellPower).toBe(40)
    expect(all.schools).toEqual({})

    const holy: SourcedEffect = { target: 'spellPower', value: 10, from: 'attackPower', schools: 2, notCounted: 'school' }
    const t = statTotals(warrior, human, [], [holy], 60)
    expect(t.spellPower).toBe(0)
    expect(t.schools).toEqual({ holy: { spellPower: [{ label: 'From Attack Power', value: 40 }] } })
  })

  it("counts some schools' crit on their own lines, and a school buff only while it's switched on", () => {
    const fireFrost: SourcedEffect = { target: 'critSpell', value: 5, schools: 4 | 16, notCounted: 'school', source: 'Talents' }
    const off: SourcedEffect = { target: 'spellPower', value: 30, schools: 32, notCounted: 'active' }
    const t = statTotals(warrior, human, [], [fireFrost, off], 60)
    expect(t.schools.fire?.critSpell).toEqual([{ label: 'Talents', value: 5 }])
    expect(t.schools.frost?.critSpell).toEqual([{ label: 'Talents', value: 5 }])
    expect(t.schools.shadow).toBeUndefined()
    const on = statTotals(warrior, human, [], [{ ...off, notCounted: undefined }], 60)
    expect(on.spellPower).toBe(0)
    expect(on.schools.shadow?.spellPower).toEqual([{ label: 'Talents', value: 30 }])
  })
})
