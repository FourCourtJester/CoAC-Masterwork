import { describe, expect, it } from 'vitest'
import type { ItemSource } from '../data/schema.ts'
import { costText, formatMoney, reagentsText, reputationText, rowCost } from './cost.ts'

const refs = {
  12359: { name: 'Thorium Bar', quality: 1 },
  12360: { name: 'Arcanite Bar', quality: 2 },
  1414502: { name: 'Mark of Triumph', quality: 4 },
}
const file = { itemRefs: refs, factions: { 529: 'Argent Dawn' } }

describe('cost text', () => {
  it('formats money like the game', () => {
    expect(formatMoney(125003)).toBe('12g 50s 3c')
    expect(formatMoney(320)).toBe('3s 20c')
    expect(formatMoney(75)).toBe('75c')
    expect(formatMoney(10000)).toBe('1g')
  })

  it('lists materials and prices with counts', () => {
    expect(reagentsText([{ id: 12359, count: 80 }, { id: 12360, count: 12 }], refs)).toBe('80× Thorium Bar, 12× Arcanite Bar')
    expect(costText({ items: [{ id: 1414502, count: 30 }], money: 125000, honor: 1500 }, refs)).toBe(
      '30× Mark of Triumph, 12g 50s, 1500 honor',
    )
    expect(reagentsText([{ id: 5, count: 1 }], refs)).toBe('1× Item 5')
  })

  it('names the reputation rank and faction', () => {
    expect(reputationText({ faction: 529, rank: 6 }, file.factions)).toBe('Revered with Argent Dawn')
    expect(reputationText({ faction: 1, rank: 7 }, file.factions)).toBe('Exalted')
  })
})

describe('rowCost', () => {
  const craft: ItemSource = { type: 'crafted', id: 1, name: 'Plans', maps: [], reagents: [{ id: 12359, count: 80 }] }
  const vendor: ItemSource = { type: 'vendor', id: 2, name: 'Quartermaster', maps: [0], cost: { money: 50000 } }

  it('shows materials for crafts and the price for vendors', () => {
    expect(rowCost('crafted', [craft], undefined, file)).toBe('80× Thorium Bar')
    expect(rowCost('vendor', [vendor], { faction: 529, rank: 6 }, file)).toBe('5g · Revered')
  })

  it('shows nothing for drops', () => {
    expect(rowCost('drop', [{ type: 'drop', id: 3, name: 'Boss', maps: [0] }], undefined, file)).toBe('')
  })
})
