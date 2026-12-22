import { describe, expect, it } from 'vitest'
import type { ItemSource } from '../../coac-spellbook/schema/schema.ts'
import { costText, formatMoney, partText, reagentsText, reputationText, rowCostParts } from './cost.ts'

const refs = {
  12359: { name: 'Thorium Bar', quality: 1, icon: 'INV_Ingot_07' },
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

describe('rowCostParts', () => {
  const craft: ItemSource = { type: 'crafted', id: 1, name: 'Plans', maps: [], reagents: [{ id: 12359, count: 80 }] }
  const vendor: ItemSource = { type: 'vendor', id: 2, name: 'Quartermaster', maps: [0], cost: { money: 50000 } }

  it('shows materials for crafts and the price for vendors', () => {
    expect(rowCostParts('crafted', [craft], undefined, file)).toEqual([
      { kind: 'item', id: 12359, count: 80, name: 'Thorium Bar', quality: 1, icon: 'INV_Ingot_07' },
    ])
    const price = rowCostParts('vendor', [vendor], { faction: 529, rank: 6 }, file)
    expect(price).toEqual([
      { kind: 'money', copper: 50000 },
      { kind: 'text', text: 'Revered' },
    ])
    expect(price.map(partText)).toEqual(['5g', 'Revered'])
  })

  it("shows what an enchant's quest asks for, and the reputation it needs", () => {
    const quest: ItemSource = {
      type: 'quest',
      id: 8246,
      name: 'Signets of the Zandalar',
      maps: [0],
      cost: { items: [{ id: 12360, count: 15 }], money: 300000 },
      reputation: { faction: 270, rank: 7 },
    }
    expect(rowCostParts('quest', [quest], undefined, file).map(partText)).toEqual(['15× Arcanite Bar', '30g', 'Exalted'])
    expect(rowCostParts('quest', [{ type: 'quest', id: 1, name: 'Other', maps: [0] }], undefined, file)).toEqual([])
  })

  it('shows nothing for drops', () => {
    expect(rowCostParts('drop', [{ type: 'drop', id: 3, name: 'Boss', maps: [0] }], undefined, file)).toEqual([])
  })
})
