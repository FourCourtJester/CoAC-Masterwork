import { describe, expect, it } from 'vitest'
import type { ClassInfo } from '../../coac-spellbook/schema/schema.ts'
import { statTotals } from './build.ts'
import {
  boostedBuffEffects,
  classBuffChoices,
  classBuffEffects,
  classBuffs,
  dropUntaughtBuffs,
  cleanTalents,
  conditionalBuffs,
  parseTalents,
  serializeTalents,
  setClassBuff,
  sharedName,
  talentEffects,
  talentWield,
  trackTalents,
} from './talents.ts'

const cls = {
  id: 12,
  name: 'Barbarian',
  power: 3,
  races: [1],
  base: { strength: 50, agility: 50, stamina: 100, intellect: 20, spirit: 20, health: 1000, mana: 0 },
  talents: [
    { id: 1, name: 'Savagery', ranks: [1, 2, 3].map((r) => ({ spell: r, text: '', effects: [{ target: 'critMelee', value: r }] })) },
    { id: 2, name: 'Bear Instinct', ranks: [{ spell: 9, text: '', effects: [{ target: 'armor', value: 20, percent: true, notCounted: 'form' }] }] },
    { id: 3, name: 'Thick Hide', spec: 7, automatic: true, ranks: [{ spell: 10, text: '', effects: [{ target: 'stamina', value: 10, percent: true }] }] },
    { id: 4, name: 'Other spec', spec: 8, automatic: true, ranks: [{ spell: 11, text: '', effects: [{ target: 'strength', value: 99 }] }] },
  ],
} as unknown as ClassInfo

describe('a support track', () => {
  const support = {
    ...cls,
    talents: [
      { id: 10, name: 'Presence', spec: 7, choiceGroup: 3, level: 20, ranks: [{ spell: 1, text: '', effects: [{ target: 'hitMelee', value: 1 }] }] },
      { id: 11, name: 'Other aura', spec: 7, choiceGroup: 3, level: 20, ranks: [{ spell: 2, text: '', effects: [] }] },
      { id: 12, name: 'Growth', spec: 7, choiceGroup: 2, level: 10, ranks: [{ spell: 3, text: '', effects: [{ target: 'strength', value: 5 }] }] },
    ],
  } as unknown as ClassInfo

  it('lists the track apart from the trees, a tier per choice in level order', async () => {
    const { trees } = await import('./talentTree.ts')
    expect(trees(support, 7).specTree).toEqual([])
    const { track } = trackTalents(support, 7)
    expect(track.map((t) => [t.level, t.options.map((o) => o.id)])).toEqual([
      [10, [12]],
      [20, [10, 11]],
    ])
  })

  it('counts nothing until picked, and one option per tier', () => {
    expect(statTotals(support, undefined, [], talentEffects(support, 7, {})).bonus.hitMelee).toBeUndefined()
    expect(statTotals(support, undefined, [], talentEffects(support, 7, { 10: 1 })).bonus.hitMelee).toBe(1)
    expect(talentEffects(support, 7, { 10: 1, 11: 1 })).toHaveLength(1)
  })
})

describe('talent effects', () => {
  it('counts the chosen rank, and the chosen spec passives', () => {
    const effects = talentEffects(cls, 7, { 1: 2, 2: 1 })
    const totals = statTotals(cls, undefined, [], effects)
    expect(totals.bonus.critMelee).toBe(2)
    expect(totals.primary.stamina).toBe(110) // +10% from the spec passive
    expect(totals.primary.strength).toBe(50) // another spec's passive doesn't count
    expect(totals.armor).toBe(100) // the form-only armor isn't counted: 2 per agility only
  })

  it('gathers what the chosen talents let the character wield', () => {
    const gripping = {
      ...cls,
      talents: [
        { id: 20, name: "Thane's Grip", wield: { titanGrip: true }, ranks: [{ spell: 20, text: '', effects: [] }] },
        { id: 21, name: "Valkyr's Grip", spec: 8, automatic: true, wield: { titanGrip: true, polearms: true, dualWield: true }, ranks: [{ spell: 21, text: '', effects: [] }] },
      ],
    } as unknown as ClassInfo
    expect(talentWield(gripping, 7)).toEqual({})
    expect(talentWield(gripping, 7, { 20: 1 })).toEqual({ titanGrip: true })
    expect(talentWield(gripping, 8)).toEqual({ titanGrip: true, polearms: true, dualWield: true })
    const shieldlord = {
      ...cls,
      talents: [
        { id: 30, name: "Shieldlord's Strength", wield: { shield: 32, weapons: [5] }, ranks: [{ spell: 30, text: '', effects: [] }] },
        { id: 31, name: 'Polearm Training', wield: { shield: 64, weapons: [6] }, ranks: [{ spell: 31, text: '', effects: [] }] },
      ],
    } as unknown as ClassInfo
    expect(talentWield(shieldlord, 7, { 30: 1, 31: 1 })).toEqual({ shield: 96, weapons: [5, 6] })
  })

  it('round-trips choices through a share link', () => {
    expect(parseTalents(serializeTalents({ 1: 2, 5: 1 }))).toEqual({ 1: 2, 5: 1 })
    expect(serializeTalents({ 1: 2, 5: 1 })).toBe('1-2_5-1')
    expect(parseTalents('x-1_2-0_3-2')).toEqual({ 3: 2 })
    // Links from before the shorter format.
    expect(parseTalents('x:1,2:0,3:2')).toEqual({ 3: 2 })
  })
})

describe('a debuff on the target', () => {
  // Earthmother's Precision: +3% chance for spells to hit the enemy, and its own +1% crit.
  const debuffing = {
    ...cls,
    talents: [
      {
        id: 30,
        name: "Earthmother's Precision",
        ranks: [{ spell: 30, text: '', effects: [{ target: 'hitSpell', value: 3, debuff: true }, { target: 'critSpell', value: 1 }] }],
      },
    ],
  } as unknown as ClassInfo

  it('counts only while it is kept up', () => {
    expect(talentEffects(debuffing, 7, { 30: 1 })).toEqual([{ target: 'critSpell', value: 1 }])
    expect(talentEffects(debuffing, 7, { 30: 1, '30d': 1 })).toHaveLength(2)
    // Kept up without the talent: nothing.
    expect(talentEffects(debuffing, 7, { '30d': 1 })).toEqual([])
  })

  it('goes through a share link', () => {
    expect(serializeTalents({ 30: 1, '30d': 1 })).toBe('30-1_30d-1')
    expect(parseTalents('30-1_30d-1')).toEqual({ 30: 1, '30d': 1 })
    expect(parseTalents('30-1_30d-2_xd-1')).toEqual({ 30: 1 })
  })
})

describe('a conditional buff', () => {
  // Protective Roar: cast, +10% health while it's up. Flourishing Growth: a track's buff alone in its tier.
  const buffing = {
    ...cls,
    talents: [
      { id: 40, name: 'Protective Roar', ranks: [{ spell: 40, text: '', effects: [{ target: 'health', value: 10, percent: true, notCounted: 'active' }] }] },
      { id: 41, name: 'Savagery', ranks: [{ spell: 41, text: '', effects: [{ target: 'critMelee', value: 1 }] }] },
      { id: 42, name: 'Flourishing Growth', spec: 7, choiceGroup: 5, level: 10, ranks: [{ spell: 42, text: '', effects: [{ target: 'spirit', value: 20, notCounted: 'active' }] }] },
      { id: 43, name: 'Battle Prowess', spec: 7, choiceGroup: 6, level: 20, ranks: [{ spell: 43, text: '', effects: [{ target: 'strength', value: 5 }] }] },
      { id: 44, name: 'Horn of War', spec: 7, choiceGroup: 6, level: 20, ranks: [{ spell: 44, text: '', effects: [{ target: 'agility', value: 5, notCounted: 'active' }] }] },
      // Parry Dance: a proc's buff, at five stacks. Feral Instinct: +2% crit always, +5% more in a form.
      { id: 45, name: 'Parry Dance', ranks: [{ spell: 45, text: '', effects: [{ target: 'parry', value: 15, notCounted: 'proc', stacks: 5 }] }] },
      {
        id: 46,
        name: 'Feral Instinct',
        ranks: [{ spell: 46, text: '', effects: [{ target: 'critMelee', value: 2 }, { target: 'critMelee', value: 5, notCounted: 'form' }] }],
      },
    ],
  } as unknown as ClassInfo

  it('counts only while switched on, under Conditional', () => {
    // Off: passed on as not counted, like a form's bonus.
    expect(talentEffects(buffing, 7, { 40: 1 })).toEqual([{ target: 'health', value: 10, percent: true, notCounted: 'active' }])
    expect(talentEffects(buffing, 7, { 40: 1, '40b': 1 })).toEqual([{ target: 'health', value: 10, percent: true, source: 'Conditional' }])
    // Switched on without the talent: nothing.
    expect(talentEffects(buffing, 7, { '40b': 1 })).toEqual([])
    expect(statTotals(buffing, undefined, [], talentEffects(buffing, 7, { 40: 1, '40b': 1 })).parts.health).toContainEqual(
      expect.objectContaining({ label: 'Conditional' }),
    )
  })

  it("lists a proc's buff and a form's bonus as conditionals, counted while switched on", () => {
    expect(conditionalBuffs(buffing, 7, { 45: 1, 46: 1 }).map(([t]) => t.id)).toEqual([45, 46, 42])
    expect(talentEffects(buffing, 7, { 45: 1 })).toEqual([{ target: 'parry', value: 15, notCounted: 'proc', stacks: 5 }])
    expect(talentEffects(buffing, 7, { 45: 1, '45b': 1 })).toEqual([{ target: 'parry', value: 15, source: 'Conditional' }])
    // The always-on part counts either way; the form's only once switched on.
    expect(talentEffects(buffing, 7, { 46: 1 })).toEqual([
      { target: 'critMelee', value: 2 },
      { target: 'critMelee', value: 5, notCounted: 'form' },
    ])
    expect(talentEffects(buffing, 7, { 46: 1, '46b': 1 })).toEqual([
      { target: 'critMelee', value: 2 },
      { target: 'critMelee', value: 5, source: 'Conditional' },
    ])
  })

  it("lists a track's tier of buffs with the conditional buffs, and a mixed tier in the track", () => {
    const { track, trackBuffs } = trackTalents(buffing, 7)
    expect(track.map((t) => t.options.map((o) => o.id))).toEqual([[43, 44]])
    expect(trackBuffs.map((t) => t.id)).toEqual([42])
    // Offered whether or not picked; a mixed tier's buff once it's picked.
    expect(conditionalBuffs(buffing, 7, { 40: 1 }).map(([t]) => t.id)).toEqual([40, 42])
    expect(conditionalBuffs(buffing, 7, { 44: 1 }).map(([t]) => t.id)).toEqual([44, 42])
    expect(conditionalBuffs(buffing, 7, {}).map(([t]) => t.id)).toEqual([42])
    // Switching a track's buff on picks it.
    expect(talentEffects(buffing, 7, { 42: 1, '42b': 1 })).toEqual([{ target: 'spirit', value: 20, source: 'Conditional' }])
  })

  it('goes through a share link and storage', () => {
    expect(serializeTalents({ 40: 1, '40b': 1 })).toBe('40-1_40b-1')
    expect(parseTalents('40-1_40b-1')).toEqual({ 40: 1, '40b': 1 })
    expect(cleanTalents({ 40: 1, '40b': 1, '40x': 1 })).toEqual({ 40: 1, '40b': 1 })
  })
})

describe("the class's stances and buffs", () => {
  const buffs = [
    { id: 100, spell: 101, name: 'Battle Stance', stance: true, groups: [-1], effects: [{ target: 'critMelee', value: 3 }] },
    { id: 200, spell: 200, name: 'Defensive Stance', stance: true, groups: [-1], effects: [{ target: 'armor', value: 10, percent: true }] },
    {
      id: 300,
      spell: 300,
      name: 'Battle Shout',
      effects: [
        { target: 'strength', value: 25 },
        { target: 'agility', value: 15 },
        { target: 'block', value: 50, notCounted: 'unmodelled' },
      ],
      // Savagery: 10% more of everything a rank; and 5 more of the second effect.
      boosts: [
        { talent: 1, ranks: [10, 20, 30], percent: true },
        { talent: 1, ranks: [5, 5, 5], effects: [1] },
      ],
    },
  ]
  const warrior = { ...cls, buffs } as unknown as ClassInfo

  it('counts only those switched on, under Conditional, and one of each group', () => {
    expect(classBuffEffects(warrior, 7, {})).toEqual([])
    expect(classBuffEffects(warrior, 7, { '100s': 1, '200s': 1 })).toEqual([{ target: 'critMelee', value: 3, source: 'Conditional' }])
    const totals = statTotals(warrior, undefined, [], classBuffEffects(warrior, 7, { '300s': 1 }))
    expect(totals.primary.strength).toBe(75)
  })

  it('switches the others of its group off', () => {
    expect(setClassBuff(warrior, { '100s': 1, '300s': 1 }, buffs[1] as never, true)).toEqual({ '200s': 1, '300s': 1 })
    expect(setClassBuff(warrior, { '100s': 1 }, buffs[0] as never, false)).toEqual({})
  })

  it("adds its talents' boosts at their ranks, all effects' first, rounded down", () => {
    const shout = buffs[2] as never
    expect(boostedBuffEffects(shout, new Map())).toBe(buffs[2]!.effects)
    // Rank 2: 20% more of each, then 5 more of the second, in a step of its own.
    expect(boostedBuffEffects(shout, new Map([[1, 2]])).map((e) => e.value)).toEqual([30, 23, 60])
    // What isn't counted stays so.
    expect(classBuffEffects(warrior, 7, { 1: 3, '300s': 1 })).toEqual([
      { target: 'strength', value: 32, source: 'Conditional' },
      { target: 'agility', value: 24, source: 'Conditional' },
      { target: 'block', value: 65, notCounted: 'unmodelled' },
    ])
  })

  it("has a talent's stance only while the talent is learned", () => {
    const taught = { id: 400, spell: 400, name: 'Taught Stance', stance: true, groups: [-1], talent: 1, effects: [{ target: 'critMelee', value: 5 }] }
    const withTaught = { ...cls, buffs: [...buffs, taught] } as unknown as ClassInfo
    expect(classBuffs(withTaught, 7, {}).map((b) => b.id)).toEqual([100, 200, 300])
    expect(classBuffs(withTaught, 7, { 1: 1 }).map((b) => b.id)).toEqual([100, 200, 300, 400])
    // A link with the stance but not the talent counts nothing for it.
    expect(classBuffEffects(withTaught, 7, { '400s': 1 })).toEqual([])
    expect(classBuffEffects(withTaught, 7, { 1: 1, '400s': 1 })).toEqual([{ target: 'critMelee', value: 5, source: 'Conditional' }])
    // Unlearning the talent switches its stance off; the others stay.
    expect(dropUntaughtBuffs(withTaught, 7, { '300s': 1, '400s': 1 })).toEqual({ '300s': 1 })
    const kept = { 1: 1, '400s': 1 }
    expect(dropUntaughtBuffs(withTaught, 7, kept)).toBe(kept)
  })

  it('goes through a share link and storage', () => {
    expect(parseTalents(serializeTalents({ 1: 2, '100s': 1 }))).toEqual({ 1: 2, '100s': 1 })
    expect(cleanTalents({ '100s': 2, '200s': 1 })).toEqual({ '200s': 1 })
  })
})

describe('random rolls', () => {
  it('equips a roll with its item and clears it with the slot', async () => {
    const { equip, parseBuild, serializeBuild } = await import('./build.ts')
    const item = { id: 15051, inventoryType: 3 } as never
    const build = equip({ gear: {} }, 'shoulder', item, new Map(), 'of Critical Might')
    expect(build).toEqual({ gear: { shoulder: 15051 }, rolls: { shoulder: 'of Critical Might' } })
    expect(parseBuild(new URLSearchParams(serializeBuild(build)))).toEqual(build)
    expect(equip(build, 'shoulder', undefined, new Map())).toEqual({ gear: {} })
  })

  it('adds a roll to the item: suffix and stats', async () => {
    const { withRoll } = await import('./rolls.ts')
    const rolled = withRoll({ name: 'Black Dragonscale Shoulders', stats: { strength: 0, stamina: 11 } } as never, {
      suffix: 'of Critical Might',
      stats: { strength: 5, critRating: 4 },
    })
    expect(rolled).toMatchObject({ name: 'Black Dragonscale Shoulders of Critical Might', stats: { strength: 5, stamina: 11, critRating: 4 } })
  })
})

describe('classBuffChoices', () => {
  const buff = (id: number, name: string, groups?: number[], stance?: true) => ({ id, spell: id, name, groups, stance, effects: [] })
  const buffs = [
    buff(1, 'Boon of the Bear', [9], true),
    buff(2, 'Earthen Endurance', [60]),
    buff(3, 'Boon of the Hawk', [9], true),
    buff(4, 'Grove Instinct', [7, 51]),
    buff(5, 'Primal Instinct', [7, 50]),
    buff(6, 'Boon of the Wolf', [9], true),
  ]

  it('gathers buffs that are one at a time into named choices: stances, then other sets, then the rest', () => {
    const entries = classBuffChoices(buffs)
    expect(entries.map((e) => ('buff' in e ? e.buff.name : `${e.name}: ${e.options.map((o) => o.id).join(',')}`))).toEqual([
      'Boon: 1,3,6',
      'Instinct: 4,5',
      'Earthen Endurance',
    ])
    expect(entries[0]).toMatchObject({ stances: true })
    expect(entries[1]).toMatchObject({ stances: false })
  })

  it('keeps buffs apart when not each rules out every other', () => {
    // 1 and 3 each clash with 2, but not with each other.
    const chain = [buff(1, 'Ice Ward', [1]), buff(2, 'Fire Ward', [1, 2]), buff(3, 'Bone Ward', [2])]
    expect(classBuffChoices(chain).every((e) => 'buff' in e)).toBe(true)
  })

  it('names a choice from the words its buffs share', () => {
    expect(sharedName(['Boon of the Bear', 'Boon of the Hawk'])).toBe('Boon')
    expect(sharedName(['Grove Instinct', 'Primal Instinct'])).toBe('Instinct')
    expect(sharedName(['Runic Tattoos: Arcane', 'Runic Tattoos: Earth'])).toBe('Runic Tattoos')
    expect(sharedName(['Greater Mark of Korth’azz', "Mark of Korth'azz"])).toBe("Mark of Korth'azz")
    expect(sharedName(['Brutal Roar', 'Enduring Shout'])).toBeUndefined()
  })
})
