import { describe, expect, it } from 'vitest'
import type { Item } from '../../coac-spellbook/schema/schema.ts'
import { itemTypeGroup } from '../data/labels.ts'
import {
  clearFilters, DEFAULT_QUERY, dps, filterItems, hasFilters, matchesStatFilters, parseQuery, parseStatFilters, serializeQuery, serializeStatFilters,
  type ItemQuery,
} from './query.ts'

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
  it('sorts by quality, then item level, by default', () => {
    expect(ids(filterItems(all, DEFAULT_QUERY))).toEqual([10012, 3, 2, 4])
    expect(ids(filterItems(all, q({ sort: 'itemLevel' })))).toEqual([10012, 3, 2, 4])
  })

  it('searches by name or exact ID', () => {
    expect(ids(filterItems(all, q({ search: 'crown' })))).toEqual([10012])
    expect(ids(filterItems(all, q({ search: '3' })))).toEqual([3])
  })

  it('filters by slot, armor type and weapon type', () => {
    expect(ids(filterItems(all, q({ slot: 'head' })))).toEqual([10012, 2])
    expect(ids(filterItems(all, q({ armorType: 'plate' })))).toEqual([2])
    expect(ids(filterItems(all, q({ weaponType: 'sword' })))).toEqual([3])
  })

  it('filters by item level, weapon DPS and weapon speed', () => {
    expect(ids(filterItems(all, q({ minItemLevel: 60, maxItemLevel: 62 })))).toEqual([3, 2])
    expect(ids(filterItems(all, q({ minDps: 25 })))).toEqual([3])
    expect(ids(filterItems(all, q({ maxDps: 25 })))).toEqual([])
    expect(ids(filterItems(all, q({ minSpeed: 2.5, maxSpeed: 2.5 })))).toEqual([3])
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
    expect(ids(filterItems(all, q({ stats: [{ key: 'intellect' }] })))).toEqual([10012, 4])
    expect(ids(filterItems(all, q({ stats: [{ key: 'intellect' }, { key: 'spellPower' }] })))).toEqual([10012])
  })

  it('leaves out items with an excluded stat', () => {
    expect(ids(filterItems(all, q({ stats: [{ key: 'intellect', exclude: true }] })))).toEqual([3, 2])
    expect(ids(filterItems(all, q({ stats: [{ key: 'intellect' }, { key: 'spellPower', exclude: true }] })))).toEqual([4])
  })

  it('filters enchants and consumables by armor too', () => {
    const filters = parseStatFilters('armor,-stamina')
    expect(serializeStatFilters(filters)).toBe('armor,-stamina')
    expect(matchesStatFilters({ stats: {}, armor: 70 }, filters)).toBe(true)
    expect(matchesStatFilters({ stats: { stamina: 9 }, armor: 70 }, filters)).toBe(false)
    expect(matchesStatFilters({ stats: {} }, filters)).toBe(false)
  })

  it('matches stats an item gets from its random rolls, any roll will do', () => {
    // The ring can roll Haste (of Speed) or Spirit (of the Owl).
    const rolls = (i: Item) =>
      i === ring
        ? [
            { name: 'Ring of Speed', stats: { ...ring.stats, hasteRating: 10 } },
            { name: 'Ring of the Owl', stats: { ...ring.stats, spirit: 8 } },
          ]
        : []
    const filter = (stats: ItemQuery['stats']) => ids(filterItems(all, q({ stats }), { variants: rolls }))
    expect(filter([{ key: 'hasteRating' }])).toEqual([4])
    expect(filter([{ key: 'spirit', exclude: true }])).toEqual([10012, 3, 2, 4])
    // One roll has to pass them all: none gives both.
    expect(filter([{ key: 'hasteRating' }, { key: 'spirit' }])).toEqual([])
    expect(filter([{ key: 'hasteRating' }, { key: 'spirit', exclude: true }])).toEqual([4])
    // Every roll keeps the ring's Intellect.
    expect(filter([{ key: 'intellect', exclude: true }])).toEqual([3, 2])
  })

  it('finds items by the name of a random roll, with the stat filters on that same roll', () => {
    const rolls = (i: Item) =>
      i === ring
        ? [
            { name: 'Ring of the Blade Lord', stats: { ...ring.stats, hasteRating: 10 } },
            { name: 'Ring of the Owl', stats: { ...ring.stats, spirit: 8 } },
          ]
        : []
    const filter = (search: string, stats: ItemQuery['stats'] = []) =>
      ids(filterItems(all, q({ search, stats }), { variants: rolls }))
    expect(filter('blade lord')).toEqual([4])
    expect(filter('lord blade')).toEqual([4])
    expect(filter('owl', [{ key: 'spirit' }])).toEqual([4])
    // The Owl roll has no Haste, and the Blade Lord roll has it.
    expect(filter('owl', [{ key: 'hasteRating' }])).toEqual([])
    // A name match on the item itself lets any roll pass the stat filters.
    expect(filter('ring', [{ key: 'hasteRating' }])).toEqual([4])
    expect(filter('blade lord')).not.toContain(3)
  })

  it('filters by map', () => {
    expect(ids(filterItems(all, q({ map: 645 })))).toEqual([3])
  })

  it('filters by source, as the slot picker groups it', () => {
    const category = (i: Item) => (i.tag?.text === 'Worldforged' ? 'worldforged' : i.id === 3 ? 'dungeon' : 'vendor')
    expect(ids(filterItems(all, q({ category: 'worldforged' }), { category }))).toEqual([4])
    expect(ids(filterItems(all, q({ category: 'dungeon' }), { category }))).toEqual([3])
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

describe('Armor/Weapons, special effects and resistances', () => {
  const trinket = item({ id: 5, name: 'Trinket', inventoryType: 12, class: 4, subclass: 0, spells: [{ id: 1, trigger: 0 }] })
  const cloak = item({ id: 6, name: 'Cloak', inventoryType: 16, resistances: { fire: 10 }, spells: [{ id: 2, trigger: 1 }] })
  const shield = item({ id: 7, name: 'Shield', inventoryType: 14, class: 4, subclass: 6 })
  const items = [...all, trinket, cloak, shield]
  const ids = (query: Partial<ItemQuery>) => filterItems(items, q(query)).map((i) => i.id).sort((a, b) => a - b)

  it('splits armour (jewellery and cloaks too) from weapons (shields too)', () => {
    expect(ids({ kind: 'armor' })).toEqual([2, 4, 5, 6, 10012])
    expect(ids({ kind: 'weapon' })).toEqual([3, 7])
  })

  it('filters by special effect, by kind or none at all', () => {
    expect(ids({ effect: 'any' })).toEqual([5, 6])
    expect(ids({ effect: 'use' })).toEqual([5])
    expect(ids({ effect: 'equip' })).toEqual([6])
    expect(ids({ effect: 'hit' })).toEqual([])
    expect(ids({ effect: 'none' })).toEqual([2, 3, 4, 7, 10012])
  })

  it('filters by resistance like a stat', () => {
    expect(ids({ stats: [{ key: 'fireResistance' }] })).toEqual([6])
    expect(ids({ kind: 'armor', stats: [{ key: 'fireResistance', exclude: true }] })).toEqual([2, 4, 5, 10012])
  })
})

describe('hasFilters and clearFilters', () => {
  it('tells a filtered query from a sorted one, and clears the filters but not the sort', () => {
    expect(hasFilters(q({ sort: 'name' }))).toBe(false)
    expect(hasFilters(q({ minDps: 10 }))).toBe(true)
    expect(hasFilters(q({ kind: 'weapon' }))).toBe(true)
    expect(hasFilters(q({ effect: 'none' }))).toBe(true)
    expect(clearFilters(q({ search: 'x', category: 'raid', minSpeed: 2, sort: 'name', descending: false }))).toEqual(
      q({ sort: 'name', descending: false }),
    )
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
      search: 'helm', kind: 'armor', slot: 'head', armorType: 'plate', category: 'dungeon', map: 645,
      minItemLevel: 50, maxItemLevel: 70, effect: 'use',
      stats: [{ key: 'strength' }, { key: 'spirit', exclude: true }, { key: 'fireResistance' }], sort: 'strength', descending: false,
    })
    expect(parseQuery(serializeQuery(query))).toEqual(query)
    const weapons = q({ kind: 'weapon', slot: 'off-hand', weaponType: 'shield', minDps: 20, maxDps: 40.5, minSpeed: 1.5, maxSpeed: 3.8 })
    expect(parseQuery(serializeQuery(weapons))).toEqual(weapons)
  })

  it('puts the slot and type filters under the Armor/Weapons toggle', () => {
    // Links from before the toggle imply it.
    expect(parseQuery(new URLSearchParams('slot=two-hand')).kind).toBe('weapon')
    expect(parseQuery(new URLSearchParams('weapon=sword')).kind).toBe('weapon')
    expect(parseQuery(new URLSearchParams('armor=plate')).kind).toBe('armor')
    // A filter that doesn't belong under the toggle is dropped.
    expect(parseQuery(new URLSearchParams('kind=armor&slot=two-hand&weapon=sword&dps_min=10'))).toMatchObject({
      kind: 'armor', slot: '', weaponType: '', minDps: undefined,
    })
    expect(parseQuery(new URLSearchParams('kind=weapon&armor=plate')).armorType).toBe('')
    expect(parseQuery(new URLSearchParams('dps_min=10')).minDps).toBeUndefined()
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
    expect(parseQuery(new URLSearchParams('stats=agility,stamina')).stats).toEqual([{ key: 'agility' }, { key: 'stamina' }])
  })

  it('writes an excluded stat with a minus', () => {
    const query = q({ stats: [{ key: 'agility' }, { key: 'spirit', exclude: true }] })
    expect(serializeQuery(query).get('stats')).toBe('agility,-spirit')
    expect(parseQuery(new URLSearchParams('stats=agility,-agility,-bogus')).stats).toEqual([{ key: 'agility' }])
  })

  it('ignores unknown values', () => {
    const parsed = parseQuery(new URLSearchParams('sort=bogus&stats=strength,bogus&from=nope&quality=4&slot=elbow&armor=silk'))
    expect(parsed.sort).toBe('tier')
    expect(parsed.stats).toEqual([{ key: 'strength' }])
    expect(parsed.category).toBe('')
    expect(serializeQuery(parsed).toString()).toBe('stats=strength')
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

describe('group by type', () => {
  it('groups one-handers before two-handers, each by weapon type, sorted within each', () => {
    const w = (id: number, inventoryType: number, subclass: number, itemLevel: number) =>
      item({ id, inventoryType, class: 2, subclass, itemLevel })
    const items = [w(1, 17, 1, 60), w(2, 13, 4, 55), w(3, 13, 0, 50), w(4, 17, 5, 60), w(5, 13, 0, 58)]
    expect(ids(filterItems(items, q({ group: 'type' })))).toEqual([5, 3, 2, 1, 4])
    // Within each type, the sort: lowest item level first.
    expect(ids(filterItems(items, q({ group: 'type', sort: 'itemLevel', descending: false })))).toEqual([3, 5, 2, 1, 4])
    expect(itemTypeGroup(items[0]!).label).toBe('Two-Hand · Axe')
    expect(itemTypeGroup(helm).label).toBe('Head · Plate')
  })

  it('reads from a link', () => {
    expect(parseQuery(new URLSearchParams('group=type')).group).toBe('type')
    expect(serializeQuery(q({ group: 'type' })).toString()).toBe('group=type')
    // Clearing the filters keeps it.
    expect(clearFilters(q({ group: 'type', minDps: 10 })).group).toBe('type')
  })
})
