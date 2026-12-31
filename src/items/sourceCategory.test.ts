import { describe, expect, it } from 'vitest'
import type { Item, ItemSource, MapInfo } from '../../coac-spellbook/schema/schema.ts'
import { sourceCategory } from './sourceCategory.ts'

const maps = new Map<number, MapInfo>([
  [0, { id: 0, name: 'Eastern Kingdoms', type: 'world', phase: 1 }],
  [230, { id: 230, name: 'Blackrock Depths', type: 'dungeon', phase: 1 }],
  [309, { id: 309, name: "Zul'Gurub", type: 'raid', phase: 2 }],
])
const item = (sources: ItemSource[], tag?: string) => ({ sources, ...(tag && { tag: { text: tag } }) }) as Item

describe('sourceCategory', () => {
  it('names the boss in a dungeon, or a general drop', () => {
    expect(sourceCategory(item([{ type: 'drop', id: 1, name: 'Emperor Dagran Thaurissan', maps: [230] }]), maps)).toEqual({
      category: 'dungeon',
      detail: 'Emperor Dagran Thaurissan',
    })
    expect(
      sourceCategory(
        item([
          { type: 'drop', id: 1, name: 'Anvilrage Guardsman', maps: [230] },
          { type: 'drop', id: 2, name: 'Anvilrage Warden', maps: [230] },
        ]),
        maps,
      ).detail,
    ).toBe('General drop')
    expect(sourceCategory(item([{ type: 'drop', id: 1, name: 'Hakkar', maps: [309] }]), maps).category).toBe('raid')
  })

  it('puts Worldforged first, and world drops by zone', () => {
    expect(sourceCategory(item([{ type: 'object', id: 1, name: 'Andorhal Manual', maps: [0] }], 'Worldforged'), maps)).toEqual({
      category: 'worldforged',
      detail: 'Eastern Kingdoms',
    })
    expect(sourceCategory(item([{ type: 'drop', maps: [0], count: 40 } as ItemSource]), maps)).toEqual({
      category: 'world',
      detail: 'Eastern Kingdoms',
    })
  })

  it('names who hands out a container, whether or not the item is Worldforged', () => {
    const present: ItemSource = { type: 'container', id: 9426001, name: "Greench's Returned Present", maps: [1], event: 'Winter Veil' }
    expect(sourceCategory(item([present], 'Worldforged'), maps)).toEqual({ category: 'worldforged', detail: 'The Abominable Greench' })
    expect(sourceCategory(item([present]), maps)).toEqual({ category: 'other', detail: 'The Abominable Greench' })
  })

  it('names quests and vendors, and leaves crafted bare', () => {
    expect(sourceCategory(item([{ type: 'quest', id: 5, name: 'Saving Yenniku', maps: [0] }]), maps)).toEqual({
      category: 'quest',
      detail: 'Saving Yenniku',
    })
    expect(sourceCategory(item([{ type: 'vendor', id: 7, name: 'Halrin Kenari', maps: [0] }]), maps)).toEqual({
      category: 'vendor',
      detail: 'Halrin Kenari, Eastern Kingdoms',
    })
    expect(sourceCategory(item([{ type: 'crafted', id: 9, name: 'Plans', maps: [] }]), maps)).toEqual({
      category: 'crafted',
      detail: '',
    })
  })
})

describe('sourceCategory for upgrades', () => {
  it('names the Guardian of Time for an upgraded Worldforged rank, and kits for crafted tiers', () => {
    expect(
      sourceCategory(item([{ type: 'upgrade', id: 100, name: 'Guardian of Time', maps: [] }], 'Worldforged'), maps),
    ).toEqual({ category: 'worldforged', detail: 'Guardian of Time upgrade' })
    expect(sourceCategory(item([{ type: 'upgrade', id: 10, name: 'Superior upgrade kit', maps: [] }], 'Superior'), maps)).toEqual({
      category: 'crafted',
      detail: 'Superior upgrade kit',
    })
  })
})
