import { describe, expect, it } from 'vitest'
import type { Item } from '../data/schema.ts'
import { DEFAULT_QUERY, dps, filterItems, parseQuery, serializeQuery, type ItemQuery } from './query.ts'

function item(overrides: Partial<Item>): Item {
  return {
    id: 1, name: 'Item', quality: 2, itemLevel: 50, requiredLevel: 45, inventoryType: 1, class: 4,
    subclass: 1, allowableClass: -1, allowableRace: -1, bonding: 1, maxCount: 0, stats: {},
    sources: [{ type: 'drop', id: 1, name: 'Boss', maps: [0] }], phase: 1, ...overrides,
  }
}

const crown = item({
  id: 10012, name: 'Crown of Prophecy', quality: 4, itemLevel: 65, requiredLevel: 60,
  stats: { intellect: 18, spellPower: 23 },
  sources: [{ type: 'vendor', id: 9, name: 'Vendor', maps: [0] }],
})
const helm = item({ id: 2, name: 'Plate Helm', quality: 3, itemLevel: 60, class: 4, subclass: 4, stats: { strength: 20 } })
const sword = item({
  id: 3, name: 'Heroic Sword', quality: 3, itemLevel: 62, inventoryType: 13, class: 2, subclass: 7,
  damage: [{ min: 50, max: 100, school: 0 }], delay: 2500, stats: { strength: 5 },
  sources: [{ type: 'drop', id: 5, name: 'Boss', maps: [645], difficulty: 1 }],
})
const ring = item({
  id: 4, name: 'Ring', quality: 2, itemLevel: 40, inventoryType: 11, class: 4, subclass: 0, stats: { intellect: 5 },
  tag: { text: 'Worldforged' },
})
const all = [crown, helm, sword, ring]

const q = (overrides: Partial<ItemQuery>) => ({ ...DEFAULT_QUERY, ...overrides })
const ids = (items: Item[]) => items.map((i) => i.id)

describe('filterItems', () => {
  it('sorts by item level, highest first, by default', () => {
    expect(ids(filterItems(all, DEFAULT_QUERY))).toEqual([10012, 3, 2, 4])
  })

  it('searches by name or exact ID', () => {
    expect(ids(filterItems(all, q({ search: 'crown' })))).toEqual([10012])
    expect(ids(filterItems(all, q({ search: '3' })))).toEqual([3])
  })

  it('filters by slot, armor type and quality', () => {
    expect(ids(filterItems(all, q({ slot: 'head' })))).toEqual([10012, 2])
    expect(ids(filterItems(all, q({ itemType: '4:4' })))).toEqual([2])
    expect(ids(filterItems(all, q({ minQuality: 4 })))).toEqual([10012])
  })

  it('requires every selected stat', () => {
    expect(ids(filterItems(all, q({ stats: ['intellect'] })))).toEqual([10012, 4])
    expect(ids(filterItems(all, q({ stats: ['intellect', 'spellPower'] })))).toEqual([10012])
  })

  it('matches source type, map and difficulty on the same source', () => {
    expect(ids(filterItems(all, q({ sourceTypes: ['vendor'] })))).toEqual([10012])
    expect(ids(filterItems(all, q({ map: 645 })))).toEqual([3])
    expect(ids(filterItems(all, q({ difficulty: 1 })))).toEqual([3])
    expect(ids(filterItems(all, q({ difficulty: 0, map: 645 })))).toEqual([])
  })

  it('filters by CoA category, or by having none', () => {
    expect(ids(filterItems(all, q({ tag: 'Worldforged' })))).toEqual([4])
    expect(ids(filterItems(all, q({ tag: 'none' })))).toEqual([10012, 3, 2])
  })

  it('sorts by source label, breaking ties by item level', () => {
    const label = (i: Item) => (i.id === 3 ? 'Boss' : i.id === 10012 ? 'Vendor' : 'Random drop')
    expect(ids(filterItems(all, q({ sort: 'source', descending: false }), label))).toEqual([3, 2, 4, 10012])
    expect(ids(filterItems(all, q({ sort: 'source', descending: true }), label))).toEqual([10012, 2, 4, 3])
  })

  it('sorts by a stat or by name', () => {
    expect(ids(filterItems(all, q({ sort: 'strength' })))).toEqual([2, 3, 10012, 4])
    expect(ids(filterItems(all, q({ sort: 'name', descending: false })))).toEqual([10012, 3, 2, 4])
  })
})

describe('dps', () => {
  it('is average damage over speed', () => {
    expect(dps(sword)).toBeCloseTo(30)
    expect(dps(helm)).toBe(0)
  })
})

describe('query URL round trip', () => {
  it('omits defaults and restores every field', () => {
    expect(serializeQuery(DEFAULT_QUERY).toString()).toBe('')
    const query = q({
      search: 'helm', slot: 'head', itemType: '4:4', minQuality: 3, minItemLevel: 50, maxItemLevel: 70,
      minRequiredLevel: 40, maxRequiredLevel: 60, stats: ['strength', 'stamina'], sourceTypes: ['drop'],
      map: 645, difficulty: 1, tag: 'Worldforged', sort: 'strength', descending: false,
    })
    expect(parseQuery(serializeQuery(query))).toEqual(query)
  })

  it('ignores unknown values', () => {
    const parsed = parseQuery(new URLSearchParams('sort=bogus&stats=strength,bogus&source=drop,nope&quality=x'))
    expect(parsed.sort).toBe('itemLevel')
    expect(parsed.stats).toEqual(['strength'])
    expect(parsed.sourceTypes).toEqual(['drop'])
    expect(parsed.minQuality).toBe(0)
  })
})
