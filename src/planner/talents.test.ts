import { describe, expect, it } from 'vitest'
import type { ClassInfo } from '../data/schema.ts'
import { statTotals } from './build.ts'
import { parseTalents, serializeTalents, talentEffects } from './talents.ts'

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

describe('talent effects', () => {
  it('counts the chosen rank, and the chosen spec passives', () => {
    const effects = talentEffects(cls, 7, { 1: 2, 2: 1 })
    const totals = statTotals(cls, undefined, [], effects)
    expect(totals.bonus.critMelee).toBe(2)
    expect(totals.primary.stamina).toBe(110) // +10% from the spec passive
    expect(totals.primary.strength).toBe(50) // another spec's passive doesn't count
    expect(totals.armor).toBe(100) // the form-only armor isn't counted: 2 per agility only
  })

  it('round-trips choices through a share link', () => {
    expect(parseTalents(serializeTalents({ 1: 2, 5: 1 }))).toEqual({ 1: 2, 5: 1 })
    expect(parseTalents('x:1,2:0,3:2')).toEqual({ 3: 2 })
  })
})

describe('random rolls', () => {
  it('equips a roll with its item and clears it with the slot', async () => {
    const { equip, parseBuild, serializeBuild } = await import('./build.ts')
    const item = { id: 15051, inventoryType: 3 } as never
    const build = equip({ gear: {} }, 'shoulder', item, new Map(), 'of Critical Might')
    expect(build).toEqual({ gear: { shoulder: 15051 }, rolls: { shoulder: 'of Critical Might' } })
    expect(parseBuild(new URLSearchParams(serializeBuild(build).toString()))).toEqual(build)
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
