import { describe, expect, it } from 'vitest'
import type { ClassInfo } from '../data/schema.ts'
import { statTotals } from './build.ts'
import { parseTalents, serializeTalents, talentEffects, talentWield } from './talents.ts'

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
    const { visibleTalents } = await import('./talents.ts')
    const { specTree, track } = visibleTalents(support, 7)
    expect(specTree).toEqual([])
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
