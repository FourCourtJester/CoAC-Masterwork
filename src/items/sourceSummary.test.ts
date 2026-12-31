import { describe, expect, it } from 'vitest'
import type { Item, ItemSource, MapInfo } from '../../coac-spellbook/schema/schema.ts'
import { poolNote } from './givers.ts'
import { sourceSummary } from './sourceSummary.ts'

const maps = new Map<number, MapInfo>([
  [0, { id: 0, name: 'Eastern Kingdoms', type: 'world', phase: 1 }],
  [1, { id: 1, name: 'Kalimdor', type: 'world', phase: 1 }],
  [36, { id: 36, name: 'The Deadmines', type: 'dungeon', phase: 1 }],
  [329, { id: 329, name: 'Stratholme', type: 'dungeon', phase: 1 }],
])

function item(sources: ItemSource[]): Item {
  return {
    id: 1, name: 'Item', quality: 3, itemLevel: 60, requiredLevel: 55, inventoryType: 1, class: 4, subclass: 4,
    allowableClass: -1, allowableRace: -1, bonding: 1, maxCount: 0, stats: {}, sources, phase: 1,
  }
}

const summary = (sources: ItemSource[]) => {
  const { type: _type, ...rest } = sourceSummary(item(sources), maps)
  return rest
}

describe('sourceSummary', () => {
  it('names the creature when one creature drops it, normal and heroic alike', () => {
    expect(summary([{ type: 'drop', id: 639, name: 'Edwin VanCleef', maps: [36] }])).toEqual({
      label: 'Edwin VanCleef',
      detail: 'The Deadmines',
    })
    expect(
      summary([
        { type: 'drop', id: 639, name: 'Edwin VanCleef', maps: [36] },
        { type: 'drop', id: 639, name: 'Edwin VanCleef', maps: [36], difficulty: 1 },
      ]),
    ).toEqual({ label: 'Edwin VanCleef', detail: 'The Deadmines' })
    expect(summary([{ type: 'drop', id: 639, name: 'Edwin VanCleef', maps: [36], difficulty: 1 }]).detail).toBe(
      'The Deadmines · Heroic',
    )
  })

  it('says "Random drop" when several creatures drop it', () => {
    expect(summary([{ type: 'drop', maps: [0, 1, 36, 329], count: 411 }])).toEqual({ label: 'Random drop', detail: '4 zones' })
    expect(
      summary([
        { type: 'drop', id: 1, name: 'A', maps: [329] },
        { type: 'drop', id: 2, name: 'B', maps: [329] },
      ]),
    ).toEqual({ label: 'Random drop', detail: 'Stratholme' })
  })

  it('labels vendors, quests and crafts with the specifics underneath', () => {
    expect(summary([{ type: 'vendor', id: 9, name: 'Lokhtos Darkbargainer', maps: [0] }])).toEqual({
      label: 'Vendor',
      detail: 'Lokhtos Darkbargainer · Eastern Kingdoms',
    })
    expect(summary([{ type: 'quest', id: 5, name: 'The Active Agent', maps: [0] }])).toEqual({
      label: 'Quest',
      detail: 'The Active Agent',
    })
    expect(
      summary([{ type: 'crafted', id: 1, name: 'Plans: Lionheart Helm', maps: [], profession: 'Blacksmithing', skillRank: 300 }]),
    ).toEqual({ label: 'Crafted', detail: 'Blacksmithing · 300' })
  })

  it('prefers drops and mentions the other kinds of source', () => {
    expect(
      summary([
        { type: 'vendor', id: 9, name: 'Vendor', maps: [0] },
        { type: 'drop', id: 639, name: 'Edwin VanCleef', maps: [36] },
      ]),
    ).toEqual({ label: 'Edwin VanCleef', detail: 'The Deadmines · also Vendor' })
  })

  it("doesn't mention the upgrade line of a crafted rank", () => {
    expect(
      summary([
        { type: 'upgrade', id: 12640, name: 'Superior upgrade kit', maps: [] },
        { type: 'crafted', id: 1, name: 'Plans: Lionheart Helm', maps: [], profession: 'Blacksmithing', skillRank: 300 },
      ]),
    ).toEqual({ label: 'Crafted', detail: 'Blacksmithing · 300' })
  })

  it('names who gives a container a script hands out, and the event', () => {
    const present: ItemSource = { type: 'container', id: 9426001, name: "Greench's Returned Present", maps: [1], event: 'Winter Veil', chance: 0.769 }
    expect(summary([present])).toEqual({ label: 'The Abominable Greench', detail: 'Winterspring · Winter Veil' })
    expect(summary([{ type: 'container', id: 16885, name: 'Heavy Junkbox', maps: [0] }])).toEqual({ label: 'Container', detail: 'Heavy Junkbox' })
    // An even share of a pool isn't the item's chance; the present's other items have their own.
    expect(poolNote(present)).toMatch(/20%/)
    expect(poolNote({ ...present, chance: 15 })).toBeUndefined()
  })
})
