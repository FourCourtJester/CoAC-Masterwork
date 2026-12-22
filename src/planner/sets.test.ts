import { describe, expect, it } from 'vitest'
import type { Item, ItemSetData } from '../../coac-spellbook/schema/schema.ts'
import { setBonusItems, setBonusScore, setCounts } from './sets.ts'
import { statTotals } from './totals.ts'

const piece = (id: number, itemSet?: number): Item => ({ id, ...(itemSet && { itemSet }), stats: {} }) as Item

const sets: Record<number, ItemSetData> = {
  1: {
    name: 'Black Dragon Mail',
    items: [10, 11, 12, 13],
    bonuses: [
      { pieces: 2, spell: 100, stats: { hitRating: 10 } },
      { pieces: 3, spell: 101, stats: { critRating: 28 } },
      { pieces: 4, spell: 102, resistances: { fire: 10 } },
    ],
  },
  2: {
    name: 'The Postmaster',
    items: [20, 21, 22, 23, 24],
    bonuses: [
      { pieces: 2, spell: 200, armor: 50 },
      // A proc only, and a bonus from data without stats.
      { pieces: 3, spell: 201, partial: true },
      { pieces: 4, spell: 202 },
    ],
  },
}

describe('set bonuses', () => {
  it('counts every worn item of a set, two of one ring included', () => {
    const counts = setCounts([piece(10, 1), piece(11, 1), piece(20, 2), piece(5), piece(10, 1)])
    expect(counts).toEqual(
      new Map([
        [1, 3],
        [2, 1],
      ]),
    )
  })

  it('gives the bonuses reached that have item stats, as items', () => {
    const bonuses = setBonusItems(
      new Map([
        [1, 3],
        [2, 4],
        [9, 2],
      ]),
      sets,
    )
    expect(bonuses.map((b) => b.name)).toEqual(['Black Dragon Mail (2)', 'Black Dragon Mail (3)', 'The Postmaster (2)'])
    expect(bonuses[2]).toMatchObject({ armor: 50, class: -1, inventoryType: 0 })
  })

  it('adds the bonuses to the totals like gear', () => {
    const gear = [piece(10, 1), piece(11, 1)]
    const totals = statTotals(undefined, undefined, [...gear, ...setBonusItems(setCounts(gear), sets)], [], 60)
    expect(totals.other.hitRating).toBe(10)
  })

  it('scores the bonus an item would complete with what the other slots wear', () => {
    const weights = { hit: 1, crit: 0.5, armor: 0.1 }
    const others = new Map([[1, 1]])
    // The second piece completes the 2-piece bonus; a third would complete the 3-piece.
    expect(setBonusScore(piece(11, 1), others, sets, weights)).toBe(10)
    expect(setBonusScore(piece(11, 1), new Map([[1, 2]]), sets, weights)).toBe(14)
    // Alone, or a bonus without stats, or no set: nothing.
    expect(setBonusScore(piece(11, 1), new Map(), sets, weights)).toBe(0)
    expect(setBonusScore(piece(21, 2), new Map([[2, 2]]), sets, weights)).toBe(0)
    expect(setBonusScore(piece(5), others, sets, weights)).toBe(0)
  })
})
