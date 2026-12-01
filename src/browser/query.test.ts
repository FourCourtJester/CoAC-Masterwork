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
const sortedIds = (items: Item[]) => ids(items).sort((a, b) => a - b)

describe('filterItems', () => {
  it('sorts by item level, highest first, by default', () => {
    expect(ids(filterItems(all, DEFAULT_QUERY))).toEqual([10012, 3, 2, 4])
  })

  it('searches by name or exact ID', () => {
    expect(ids(filterItems(all, q({ search: 'crown' })))).toEqual([10012])
    expect(ids(filterItems(all, q({ search: '3' })))).toEqual([3])
  })

  it('filters by slot, armor type, weapon type and quality', () => {
    expect(ids(filterItems(all, q({ slot: 'head' })))).toEqual([10012, 2])
    expect(ids(filterItems(all, q({ armorType: 'plate' })))).toEqual([2])
    expect(ids(filterItems(all, q({ weaponType: 'sword' })))).toEqual([3])
    expect(ids(filterItems(all, q({ minQuality: 4 })))).toEqual([10012])
  })

  it('groups weapon slots: One Hand includes main hand, Ranged includes relics, Off Hand shields', () => {
    const mainHand = item({ id: 20, inventoryType: 21, class: 2, subclass: 4 })
    const relic = item({ id: 21, inventoryType: 28, class: 4, subclass: 7 })
    const shield = item({ id: 22, inventoryType: 14, class: 4, subclass: 6 })
    const twoHandSword = item({ id: 23, inventoryType: 17, class: 2, subclass: 8 })
    const more = [...all, mainHand, relic, shield, twoHandSword]
    expect(sortedIds(filterItems(more, q({ slot: 'one-hand' })))).toEqual([3, 20])
    expect(ids(filterItems(more, q({ slot: 'ranged' })))).toEqual([21])
    expect(ids(filterItems(more, q({ slot: 'off-hand' })))).toEqual([22])
    // Sword covers one- and two-handed swords; the slot narrows it.
    expect(sortedIds(filterItems(more, q({ weaponType: 'sword' })))).toEqual([3, 23])
    expect(ids(filterItems(more, q({ weaponType: 'sword', slot: 'two-hand' })))).toEqual([23])
  })

  it('filters by a location group using each map\'s kind', () => {
    const mapType = (m: number) => (m === 645 ? 'dungeon' : m === 309 ? 'raid' : 'world') as 'dungeon' | 'raid' | 'world'
    const raidDrop = item({ id: 30, sources: [{ type: 'drop', id: 9, name: 'Hakkar', maps: [309] }] })
    const more = [...all, raidDrop]
    expect(ids(filterItems(more, q({ map: 'dungeon' }), { mapType }))).toEqual([3])
    expect(ids(filterItems(more, q({ map: 'raid' }), { mapType }))).toEqual([30])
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

  it('filters by CoAC category, or by having none', () => {
    expect(ids(filterItems(all, q({ tag: 'Worldforged' })))).toEqual([4])
    expect(ids(filterItems(all, q({ tag: 'none' })))).toEqual([10012, 3, 2])
  })

  it('sorts by source label, breaking ties by item level', () => {
    const label = (i: Item) => (i.id === 3 ? 'Boss' : i.id === 10012 ? 'Vendor' : 'Random drop')
    expect(ids(filterItems(all, q({ sort: 'source', descending: false }), { sourceLabel: label }))).toEqual([3, 2, 4, 10012])
    expect(ids(filterItems(all, q({ sort: 'source', descending: true }), { sourceLabel: label }))).toEqual([10012, 2, 4, 3])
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
      search: 'helm', slot: 'head', armorType: 'plate', weaponType: 'shield', minQuality: 3, minItemLevel: 50, maxItemLevel: 70,
      minRequiredLevel: 40, maxRequiredLevel: 60, stats: ['strength', 'stamina'], sourceTypes: ['drop'],
      map: 645, difficulty: 1, tag: 'Worldforged', sort: 'strength', descending: false,
    })
    expect(parseQuery(serializeQuery(query))).toEqual(query)
  })

  it('round-trips location groups', () => {
    expect(parseQuery(serializeQuery(q({ map: 'raid' }))).map).toBe('raid')
    expect(parseQuery(new URLSearchParams('map=645')).map).toBe(645)
  })

  it('keeps older links working', () => {
    expect(parseQuery(new URLSearchParams('slot=main-hand')).slot).toBe('one-hand')
    expect(parseQuery(new URLSearchParams('slot=relic')).slot).toBe('ranged')
    expect(parseQuery(new URLSearchParams('type=4:4'))).toMatchObject({ armorType: 'plate', weaponType: '' })
    expect(parseQuery(new URLSearchParams('type=2:8'))).toMatchObject({ armorType: '', weaponType: 'sword' })
    expect(parseQuery(new URLSearchParams('type=4:6')).weaponType).toBe('shield')
  })

  it('ignores unknown values', () => {
    const parsed = parseQuery(new URLSearchParams('sort=bogus&stats=strength,bogus&source=drop,nope&quality=x&slot=elbow&armor=silk'))
    expect(parsed.sort).toBe('itemLevel')
    expect(parsed.stats).toEqual(['strength'])
    expect(parsed.sourceTypes).toEqual(['drop'])
    expect(parsed.minQuality).toBe(0)
    expect(parsed.slot).toBe('')
    expect(parsed.armorType).toBe('')
  })
})

describe('tier sort', () => {
  it('orders by quality (epic, blue, green, heirloom, then tools) before item level', async () => {
    const { tierValue } = await import('./query.ts')
    const item = (quality: number, itemLevel: number) => ({ quality, itemLevel }) as never
    const order = [item(3, 65), item(6, 10), item(4, 61), item(7, 60), item(2, 62), item(4, 60)]
      .sort((a, b) => tierValue(b) - tierValue(a))
      .map((i: { quality: number; itemLevel: number }) => `${i.quality}:${i.itemLevel}`)
    expect(order).toEqual(['4:61', '4:60', '3:65', '2:62', '7:60', '6:10'])
  })
})
