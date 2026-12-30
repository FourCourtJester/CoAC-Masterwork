import { describe, expect, it } from 'vitest'
import type { Item } from '../../coac-spellbook/schema/schema.ts'
import { collapseVersions, difficultyLabel, itemDifficulty } from './versions.ts'

function item(id: number, itemLevel: number, tag?: string, over: Partial<Item> = {}): Item {
  return {
    id, name: 'Zulian Slicer', quality: 4, itemLevel, requiredLevel: 60, inventoryType: 21, class: 2, subclass: 7,
    allowableClass: -1, allowableRace: -1, bonding: 1, maxCount: 0, stats: {}, sources: [], phase: 3,
    ...(tag && { tag: { text: tag, color: '#fff' } }),
    ...over,
  } as Item
}
const drop = (difficulty?: number) => ({ type: 'drop' as const, maps: [1], ...(difficulty && { difficulty }) }) as Item['sources'][number]

const normal = item(1, 63)
const heroic = item(2, 66, "Heroic Zul'Gurub")
const mythic = item(3, 69, 'Mythic Dungeon')
const ascended = item(4, 72, "Ascended Zul'Gurub")

describe('itemDifficulty', () => {
  it('reads the tag, whatever content it names', () => {
    expect([normal, heroic, mythic, ascended].map(itemDifficulty)).toEqual([0, 1, 2, 3])
    expect(difficultyLabel(mythic)).toBe('Mythic')
    expect(difficultyLabel(normal)).toBe('Normal')
  })
  it('falls back to the sources, when they agree', () => {
    expect(itemDifficulty(item(5, 20, undefined, { sources: [drop(2), drop(2)] }))).toBe(2)
    expect(itemDifficulty(item(5, 20, undefined, { sources: [drop(), drop(1), drop(2)] }))).toBe(0)
  })
  it('is nothing for the ranks of another ladder', () => {
    expect(itemDifficulty(item(5, 60, 'Worldforged'))).toBeUndefined()
    expect(difficultyLabel(item(5, 60, 'Refined'))).toBe('')
  })
})

describe('collapseVersions', () => {
  it('keeps the highest version where it was, and lists the rest under it', () => {
    const other = item(9, 70, undefined, { name: 'Other' })
    const { items, versions } = collapseVersions([ascended, other, mythic, heroic, normal])
    expect(items).toEqual([ascended, other])
    expect([...versions]).toEqual([[4, [ascended, mythic, heroic, normal]]])
    expect(collapseVersions([normal, other, heroic]).items).toEqual([other, heroic])
  })
  it('shows the version that scores best, at its place, and the highest between equals', () => {
    const other = item(9, 70, undefined, { name: 'Other' })
    const scores = new Map([[heroic, 120], [other, 90], [ascended, 70], [mythic, 70], [normal, 50]])
    const list = [heroic, other, mythic, ascended, normal]
    const { items, versions } = collapseVersions(list, (i) => scores.get(i)!)
    expect(items).toEqual([heroic, other])
    expect([...versions]).toEqual([[2, [ascended, mythic, heroic, normal]]])
    expect(collapseVersions([other, mythic, ascended, normal], (i) => scores.get(i)!).items).toEqual([other, ascended])
  })
  it('leaves an item with one version left as it is', () => {
    const list = [heroic]
    const { items, versions } = collapseVersions(list)
    expect(items).toBe(list)
    expect(versions.size).toBe(0)
  })
  it('keeps the main-hand and off-hand items of one name apart', () => {
    const off = item(6, 76, "Ascended Zul'Gurub", { inventoryType: 22 })
    const { items } = collapseVersions([off, ascended, normal])
    expect(items).toEqual([off, ascended])
  })
  it('leaves same-difficulty namesakes and other ladders alone', () => {
    const list = [normal, item(7, 63), item(8, 63, 'Worldforged')]
    expect(collapseVersions(list).items).toBe(list)
  })
})
