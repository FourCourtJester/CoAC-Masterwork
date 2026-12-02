import { describe, expect, it } from 'vitest'
import type { Item } from '../data/schema.ts'
import { parseBuild, serializeBuild } from './build.ts'
import { cleanWeights, itemScore, parseWeights, serializeWeights } from './statLines.ts'

const item = (extra: Partial<Item>): Item => ({ stats: {}, ...extra }) as Item

describe('item scores', () => {
  it('adds up each stat times its weight, ratings summed across their forms', () => {
    const ring = item({
      stats: { strength: 10, stamina: 8, hitRating: 5, hitMeleeRating: 5, critRating: 4 },
      armor: 0,
      resistances: { fire: 10 },
    })
    expect(itemScore(ring, { strength: 2, hit: 1.5, fireResistance: 0.5 })).toBe(20 + 15 + 5)
    expect(itemScore(ring, {})).toBe(0)
  })

  it('weighs armor and health from the item itself', () => {
    expect(itemScore(item({ stats: { health: 100 }, armor: 300 }), { armor: 0.1, health: 0.5 })).toBe(30 + 50)
  })
})

describe('weights in storage and links', () => {
  it('keeps known stats with a real, non-zero weight', () => {
    expect(cleanWeights({ hit: 1.5, crit: 0, nonsense: 3, strength: 'x', agility: Number.NaN })).toEqual({ hit: 1.5 })
    expect(cleanWeights({})).toBeUndefined()
    expect(cleanWeights(null)).toBeUndefined()
  })

  it('round-trips through a share link', () => {
    const weights = { strength: 2, hit: 1.5, fireResistance: -0.25 }
    expect(parseWeights(serializeWeights(weights))).toEqual(weights)
    const params = serializeBuild({ classId: 12, raceId: 1, gear: { head: 100 }, weights })
    expect(parseBuild(new URLSearchParams(params.toString()))).toEqual({ classId: 12, raceId: 1, gear: { head: 100 }, weights })
  })

  it('ignores a garbled weights parameter', () => {
    expect(parseWeights('hit:abc,crit,:3')).toBeUndefined()
  })
})
