/**
 * Where an item comes from, as one category and one detail: "Worldforged" and the zone, "Quest" and
 * the quest, "Vendor" and the vendor, "Dungeon" and the boss (or "General drop"), "Crafted". Used
 * by the planner's gear slots and its Source filter.
 */
import type { Item, ItemSource, MapInfo } from '../../coac-spellbook/schema/schema.ts'
import { giverOf } from './givers.ts'

export type SourceCategory = 'worldforged' | 'dungeon' | 'raid' | 'quest' | 'vendor' | 'crafted' | 'world' | 'other'

export const SOURCE_CATEGORY_LABELS: Record<SourceCategory, string> = {
  worldforged: 'Worldforged',
  dungeon: 'Dungeon',
  raid: 'Raid',
  quest: 'Quest',
  vendor: 'Vendor',
  crafted: 'Crafted',
  world: 'World Drop',
  other: 'Other',
}

/** Filter order: the common ones first. */
export const SOURCE_CATEGORIES: SourceCategory[] = ['worldforged', 'dungeon', 'raid', 'quest', 'vendor', 'crafted', 'world', 'other']

export interface CategorisedSource {
  category: SourceCategory
  detail: string
}

const count = (sources: ItemSource[]) => sources.reduce((n, s) => n + (s.count ?? 1), 0)

function placeNames(sources: ItemSource[], mapsById: Map<number, MapInfo>): string {
  const names = [...new Set(sources.flatMap((s) => s.maps))].map((m) => mapsById.get(m)?.name ?? `Map ${m}`)
  return names.length <= 2 ? names.join(', ') : `${names.length} zones`
}

/** The source kinds in the order an item's category is chosen from: a drop says the most. */
const ORDER: ItemSource['type'][] = ['drop', 'quest', 'vendor', 'crafted', 'upgrade', 'object', 'container']

/** The category and detail of an item's main source. */
export function sourceCategory(item: Item, mapsById: Map<number, MapInfo>): CategorisedSource {
  if (item.tag?.text === 'Worldforged') {
    // An upgraded rank comes from the Guardian of Time (in Stormwind and Orgrimmar); the first rank
    // from where it lies, or who gives it.
    const upgrade = item.sources.find((s) => s.type === 'upgrade')
    if (upgrade) return { category: 'worldforged', detail: `${upgrade.name ?? 'Guardian of Time'} upgrade` }
    const giver = item.sources.map(giverOf).find(Boolean)
    return { category: 'worldforged', detail: giver?.name ?? placeNames(item.sources, mapsById) }
  }
  const type = ORDER.find((t) => item.sources.some((s) => s.type === t))
  const sources = item.sources.filter((s) => s.type === type)
  const names = [...new Set(sources.map((s) => s.name).filter(Boolean))]
  const one = names.length === 1 && !sources.some((s) => s.count)
  switch (type) {
    case 'drop': {
      const kinds = new Set(sources.flatMap((s) => s.maps.map((m) => mapsById.get(m)?.type)))
      const category: SourceCategory = kinds.has('raid') ? 'raid' : kinds.has('dungeon') ? 'dungeon' : 'world'
      if (category === 'world') return { category, detail: placeNames(sources, mapsById) }
      return { category, detail: one ? names[0]! : 'General drop' }
    }
    case 'quest':
      return { category: 'quest', detail: one ? names[0]! : `${count(sources)} quests` }
    case 'vendor': {
      const where = placeNames(sources, mapsById)
      return { category: 'vendor', detail: one ? [names[0], where].filter(Boolean).join(', ') : `${count(sources)} vendors` }
    }
    case 'crafted':
      return { category: 'crafted', detail: '' }
    case 'upgrade':
      // Worldforged ranks are caught by their tag above: what's left is a crafted item upgraded with a kit.
      return { category: 'crafted', detail: names[0] ?? '' }
    case 'object':
    case 'container':
      return { category: 'other', detail: one ? (giverOf(sources[0]!)?.name ?? names[0]!) : '' }
    default:
      return { category: 'other', detail: '' }
  }
}
