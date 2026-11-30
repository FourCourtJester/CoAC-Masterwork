/**
 * Item browser query: the filters and sort order, how they map to the URL, and how they apply to
 * the item list. Kept free of React so it can be tested directly.
 */
import { SLOTS } from '../data/labels.ts'
import { SPELL_STAT_KEYS, STAT_KEYS, type Item, type SourceType, type StatKey } from '../data/schema.ts'

export type SortKey = 'itemLevel' | 'name' | 'requiredLevel' | 'quality' | 'dps' | 'source' | StatKey

export interface ItemQuery {
  search: string
  slot: string
  /** "class:subclass", for example "4:4" for plate or "2:7" for swords. */
  itemType: string
  minQuality: number
  minItemLevel?: number
  maxItemLevel?: number
  minRequiredLevel?: number
  maxRequiredLevel?: number
  /** Items must have every one of these stats. */
  stats: StatKey[]
  sourceTypes: SourceType[]
  /** Map ID the item must be obtainable on. */
  map?: number
  /** Only items with a source at this difficulty (0 is normal). */
  difficulty?: number
  /** CoA item category ("Worldforged"); "none" for items without one. */
  tag: string
  sort: SortKey
  descending: boolean
}

export const DEFAULT_QUERY: ItemQuery = {
  search: '',
  slot: '',
  itemType: '',
  minQuality: 0,
  stats: [],
  sourceTypes: [],
  tag: '',
  sort: 'itemLevel',
  descending: true,
}

const STAT_KEY_SET = new Set<string>([...Object.values(STAT_KEYS), ...SPELL_STAT_KEYS])
const SORT_KEYS = new Set<string>(['itemLevel', 'name', 'requiredLevel', 'quality', 'dps', 'source', ...STAT_KEY_SET])

/** Sorts where low-to-high reads naturally (A to Z) start ascending; numbers start high to low. */
export function defaultDescending(key: SortKey): boolean {
  return key !== 'name' && key !== 'source'
}
const SOURCE_TYPES = new Set<string>(['drop', 'object', 'vendor', 'quest', 'container', 'crafted'])

function optionalNumber(value: string | null): number | undefined {
  if (value === null || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

function list(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : []
}

/** Reads a query from URL search params. Unknown or malformed values fall back to defaults. */
export function parseQuery(params: URLSearchParams): ItemQuery {
  const sort = params.get('sort') ?? DEFAULT_QUERY.sort
  return {
    search: params.get('q') ?? '',
    slot: params.get('slot') ?? '',
    itemType: params.get('type') ?? '',
    minQuality: optionalNumber(params.get('quality')) ?? 0,
    minItemLevel: optionalNumber(params.get('ilvl_min')),
    maxItemLevel: optionalNumber(params.get('ilvl_max')),
    minRequiredLevel: optionalNumber(params.get('req_min')),
    maxRequiredLevel: optionalNumber(params.get('req_max')),
    stats: list(params.get('stats')).filter((s): s is StatKey => STAT_KEY_SET.has(s)),
    sourceTypes: list(params.get('source')).filter((s): s is SourceType => SOURCE_TYPES.has(s)),
    map: optionalNumber(params.get('map')),
    difficulty: optionalNumber(params.get('difficulty')),
    tag: params.get('tag') ?? '',
    sort: (SORT_KEYS.has(sort) ? sort : DEFAULT_QUERY.sort) as SortKey,
    descending: params.get('dir') !== 'asc',
  }
}

/** Writes a query to URL search params, leaving out defaults so URLs stay short. */
export function serializeQuery(query: ItemQuery): URLSearchParams {
  const p = new URLSearchParams()
  if (query.search) p.set('q', query.search)
  if (query.slot) p.set('slot', query.slot)
  if (query.itemType) p.set('type', query.itemType)
  if (query.minQuality) p.set('quality', String(query.minQuality))
  if (query.minItemLevel !== undefined) p.set('ilvl_min', String(query.minItemLevel))
  if (query.maxItemLevel !== undefined) p.set('ilvl_max', String(query.maxItemLevel))
  if (query.minRequiredLevel !== undefined) p.set('req_min', String(query.minRequiredLevel))
  if (query.maxRequiredLevel !== undefined) p.set('req_max', String(query.maxRequiredLevel))
  if (query.stats.length) p.set('stats', query.stats.join(','))
  if (query.sourceTypes.length) p.set('source', query.sourceTypes.join(','))
  if (query.map !== undefined) p.set('map', String(query.map))
  if (query.difficulty !== undefined) p.set('difficulty', String(query.difficulty))
  if (query.tag) p.set('tag', query.tag)
  if (query.sort !== DEFAULT_QUERY.sort) p.set('sort', query.sort)
  if (!query.descending) p.set('dir', 'asc')
  return p
}

/** Weapon damage per second, or 0 for non-weapons. */
export function dps(item: Item): number {
  if (!item.damage?.length || !item.delay) return 0
  const avg = item.damage.reduce((sum, d) => sum + (d.min + d.max) / 2, 0)
  return avg / (item.delay / 1000)
}

function sortValue(item: Item, key: SortKey, sourceLabel: (item: Item) => string): number | string {
  switch (key) {
    case 'name':
      return item.name.toLowerCase()
    case 'source':
      return sourceLabel(item).toLowerCase()
    case 'itemLevel':
      return item.itemLevel
    case 'requiredLevel':
      return item.requiredLevel
    case 'quality':
      return item.quality
    case 'dps':
      return dps(item)
    default:
      return item.stats[key] ?? 0
  }
}

/**
 * Filters and sorts. `sourceLabel` gives the text the "source" sort orders by (the list's source
 * column); without it that sort keeps item level order.
 */
export function filterItems(items: Item[], query: ItemQuery, sourceLabel: (item: Item) => string = () => ''): Item[] {
  const search = query.search.trim().toLowerCase()
  const searchId = /^\d+$/.test(search) ? Number(search) : undefined
  const slotTypes = query.slot ? new Set(SLOTS.find((s) => s.key === query.slot)?.inventoryTypes ?? []) : undefined
  const [typeClass, typeSubclass] = query.itemType ? query.itemType.split(':').map(Number) : []
  const sourceTypes = query.sourceTypes.length ? new Set(query.sourceTypes) : undefined

  const result = items.filter((item) => {
    if (search && item.id !== searchId && !item.name.toLowerCase().includes(search)) return false
    if (slotTypes && !slotTypes.has(item.inventoryType)) return false
    if (typeClass !== undefined && (item.class !== typeClass || item.subclass !== typeSubclass)) return false
    if (item.quality < query.minQuality) return false
    if (query.minItemLevel !== undefined && item.itemLevel < query.minItemLevel) return false
    if (query.maxItemLevel !== undefined && item.itemLevel > query.maxItemLevel) return false
    if (query.minRequiredLevel !== undefined && item.requiredLevel < query.minRequiredLevel) return false
    if (query.maxRequiredLevel !== undefined && item.requiredLevel > query.maxRequiredLevel) return false
    for (const stat of query.stats) if (!item.stats[stat]) return false
    if (query.tag && (item.tag?.text ?? 'none') !== query.tag) return false
    if (sourceTypes || query.map !== undefined || query.difficulty !== undefined) {
      const match = item.sources.some(
        (s) =>
          (!sourceTypes || sourceTypes.has(s.type)) &&
          (query.map === undefined || s.maps.includes(query.map)) &&
          (query.difficulty === undefined || (s.difficulty ?? 0) === query.difficulty),
      )
      if (!match) return false
    }
    return true
  })

  const dir = query.descending ? -1 : 1
  const labels = new Map<Item, string | number>()
  const value = (item: Item) => {
    let v = labels.get(item)
    if (v === undefined) labels.set(item, (v = sortValue(item, query.sort, sourceLabel)))
    return v
  }
  return result.sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    if (va < vb) return -dir
    if (va > vb) return dir
    // Stable, predictable tie-break: higher item level first, then name.
    return b.itemLevel - a.itemLevel || a.name.localeCompare(b.name)
  })
}
