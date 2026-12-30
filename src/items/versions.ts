import type { Item } from '../../coac-spellbook/schema/schema.ts'
import { DIFFICULTY_LABELS } from '../data/labels.ts'

/** The difficulty an item's tag starts with: "Heroic Dungeon", "Mythic Zul'Gurub", "Ascended Raid". */
const TAGGED: Record<string, number> = { Heroic: 1, Mythic: 2, Ascended: 3 }

/**
 * The difficulty an item belongs to (0 Normal to 3 Ascended), from its tag, or for an item without
 * one from its sources when they agree. Undefined for the ranks of another ladder (Worldforged,
 * Refined), which aren't difficulties.
 */
export function itemDifficulty(item: Pick<Item, 'tag' | 'sources'>): number | undefined {
  if (item.tag) return TAGGED[item.tag.text.split(' ')[0]!]
  const levels = new Set(item.sources.map((s) => s.difficulty ?? 0))
  return levels.size === 1 ? [...levels][0] : 0
}

/** "Normal", "Heroic", "Mythic" or "Ascended"; '' for an item without a difficulty. */
export function difficultyLabel(item: Pick<Item, 'tag' | 'sources'>): string {
  const difficulty = itemDifficulty(item)
  return difficulty === undefined ? '' : (DIFFICULTY_LABELS[difficulty] ?? '')
}

export interface Collapsed {
  /** The list with each item once, as its best version in the list. */
  items: Item[]
  /** The versions of an item that has several, highest first, by the ID of the one in `items`. */
  versions: Map<number, Item[]>
}

/**
 * Folds the difficulties of an item into one entry. Each difficulty is an item of its own, with the
 * same name and type; the one that scores best stands for them, where it was in the order, or
 * without scores (or between equals) the highest. Two items that only share a name (the main-hand and off-hand Warblade of the Hakkari) stay apart, as
 * do items of one name that aren't of different difficulties.
 */
export function collapseVersions(items: Item[], scoreOf?: (item: Item) => number): Collapsed {
  const groups = new Map<string, { item: Item; difficulty: number }[]>()
  for (const item of items) {
    const difficulty = itemDifficulty(item)
    if (difficulty === undefined) continue
    const key = [item.name, item.inventoryType, item.class, item.subclass].join('|')
    const group = groups.get(key)
    if (group) group.push({ item, difficulty })
    else groups.set(key, [{ item, difficulty }])
  }
  const versions = new Map<number, Item[]>()
  const folded = new Set<Item>()
  for (const group of groups.values()) {
    if (new Set(group.map((v) => v.difficulty)).size < 2) continue
    const sorted = group.sort((a, b) => b.difficulty - a.difficulty || b.item.itemLevel - a.item.itemLevel).map((v) => v.item)
    const best = scoreOf ? sorted.reduce((a, b) => (scoreOf(b) > scoreOf(a) ? b : a)) : sorted[0]!
    versions.set(best.id, sorted)
    for (const item of sorted) if (item !== best) folded.add(item)
  }
  return { items: folded.size ? items.filter((i) => !folded.has(i)) : items, versions }
}
