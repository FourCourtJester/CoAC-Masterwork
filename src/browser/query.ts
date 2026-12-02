/**
 * Item browser query: the filters and sort order, how they map to the URL, and how they apply to
 * the item list. Kept free of React so it can be tested directly.
 */
import { ARMOR_TYPES, LEGACY_SLOTS, SLOTS, WEAPON_TYPES } from '../data/labels.ts'
import { SPELL_STAT_KEYS, STAT_KEYS, type Item, type MapInfo, type SourceType, type StatKey } from '../data/schema.ts'

/** Location groups the Location filter offers besides single maps. */
export const LOCATION_GROUPS = ['dungeon', 'raid'] as const
export type LocationGroup = (typeof LOCATION_GROUPS)[number]

/** `score` is the planner's: items scored by the character's stat weights (sorted by the picker). */
export type SortKey = 'itemLevel' | 'tier' | 'name' | 'requiredLevel' | 'quality' | 'dps' | 'source' | 'score' | StatKey

/**
 * Quality's weight in the "tier" sort. Item level alone misleads at the cap: quality decides the
 * stat budget, so CoAC's item level 61 epics beat its item level 65 blues. Heirlooms come after
 * greens; artifact quality, which CoAC uses for profession tools, comes last.
 */
const QUALITY_RANK: Record<number, number> = { 6: 0, 0: 1, 1: 1, 7: 2, 2: 3, 3: 4, 4: 5, 5: 6 }

/** Quality first (epic, blue, green, heirloom), then item level. */
export function tierValue(item: Item): number {
  return (QUALITY_RANK[item.quality] ?? 0) * 1000 + item.itemLevel
}

export interface ItemQuery {
  search: string
  /** A key of SLOTS ("head", "one-hand", "ranged"...). The primary filter. */
  slot: string
  /** A key of ARMOR_TYPES ("cloth", "plate"...). */
  armorType: string
  /** A key of WEAPON_TYPES ("sword", "shield"...). */
  weaponType: string
  minQuality: number
  minItemLevel?: number
  maxItemLevel?: number
  minRequiredLevel?: number
  maxRequiredLevel?: number
  /** Items must have every one of these stats. */
  stats: StatKey[]
  sourceTypes: SourceType[]
  /** Where the item must be obtainable: a map ID, or every map of a kind ("dungeon", "raid"). */
  map?: number | LocationGroup
  /** Only items with a source at this difficulty (0 is normal). */
  difficulty?: number
  /** CoAC item category ("Worldforged"); "none" for items without one. */
  tag: string
  sort: SortKey
  descending: boolean
}

export const DEFAULT_QUERY: ItemQuery = {
  search: '',
  slot: '',
  armorType: '',
  weaponType: '',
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

const SLOT_KEYS = new Set(SLOTS.map((s) => s.key))
const ARMOR_KEYS = new Set(ARMOR_TYPES.map((t) => t.key))
const WEAPON_KEYS = new Set(WEAPON_TYPES.map((t) => t.key))

/**
 * Older links used type=<class>:<subclass> for both armour and weapons. Maps one onto the current
 * armor or weapon type key.
 */
function legacyType(value: string | null): { armorType?: string; weaponType?: string } {
  const m = /^(\d+):(\d+)$/.exec(value ?? '')
  if (!m) return {}
  const [itemClass, subclass] = [Number(m[1]), Number(m[2])]
  const armor = itemClass === 4 ? ARMOR_TYPES.find((t) => t.subclass === subclass) : undefined
  if (armor) return { armorType: armor.key }
  const weapon = WEAPON_TYPES.find((t) => t.matches.some(([c, sc]) => c === itemClass && sc === subclass))
  return weapon ? { weaponType: weapon.key } : {}
}

function parseLocation(value: string | null): ItemQuery['map'] {
  if (value && (LOCATION_GROUPS as readonly string[]).includes(value)) return value as LocationGroup
  return optionalNumber(value)
}

/** Reads a query from URL search params. Unknown or malformed values fall back to defaults. */
export function parseQuery(params: URLSearchParams): ItemQuery {
  const sort = params.get('sort') ?? DEFAULT_QUERY.sort
  const rawSlot = params.get('slot') ?? ''
  const slot = LEGACY_SLOTS[rawSlot] ?? rawSlot
  const legacy = legacyType(params.get('type'))
  const armorType = params.get('armor') ?? legacy.armorType ?? ''
  const weaponType = params.get('weapon') ?? legacy.weaponType ?? ''
  return {
    search: params.get('q') ?? '',
    slot: SLOT_KEYS.has(slot) ? slot : '',
    armorType: ARMOR_KEYS.has(armorType) ? armorType : '',
    weaponType: WEAPON_KEYS.has(weaponType) ? weaponType : '',
    minQuality: optionalNumber(params.get('quality')) ?? 0,
    minItemLevel: optionalNumber(params.get('ilvl_min')),
    maxItemLevel: optionalNumber(params.get('ilvl_max')),
    minRequiredLevel: optionalNumber(params.get('req_min')),
    maxRequiredLevel: optionalNumber(params.get('req_max')),
    stats: list(params.get('stats')).filter((s): s is StatKey => STAT_KEY_SET.has(s)),
    sourceTypes: list(params.get('source')).filter((s): s is SourceType => SOURCE_TYPES.has(s)),
    map: parseLocation(params.get('map')),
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
  if (query.armorType) p.set('armor', query.armorType)
  if (query.weaponType) p.set('weapon', query.weaponType)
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
    case 'tier':
      return tierValue(item)
    case 'requiredLevel':
      return item.requiredLevel
    case 'quality':
      return item.quality
    case 'dps':
      return dps(item)
    case 'score':
      return 0 // the planner's slot picker sorts by score itself
    default:
      return item.stats[key] ?? 0
  }
}

export interface FilterContext {
  /** The text the "source" sort orders by (the list's source column). */
  sourceLabel?: (item: Item) => string
  /** What kind of place a map is, for location groups ("All dungeons"). */
  mapType?: (map: number) => MapInfo['type'] | undefined
}

/** Filters and sorts the items. */
export function filterItems(items: Item[], query: ItemQuery, ctx: FilterContext = {}): Item[] {
  const sourceLabel = ctx.sourceLabel ?? (() => '')
  const search = query.search.trim().toLowerCase()
  const searchId = /^\d+$/.test(search) ? Number(search) : undefined
  const slotTypes = query.slot ? new Set(SLOTS.find((s) => s.key === query.slot)?.inventoryTypes ?? []) : undefined
  const armorSubclass = ARMOR_TYPES.find((t) => t.key === query.armorType)?.subclass
  const weaponMatches = WEAPON_TYPES.find((t) => t.key === query.weaponType)?.matches
  const sourceTypes = query.sourceTypes.length ? new Set(query.sourceTypes) : undefined
  const location = query.map
  const onLocation =
    location === undefined
      ? undefined
      : typeof location === 'number'
        ? (maps: number[]) => maps.includes(location)
        : (maps: number[]) => maps.some((m) => ctx.mapType?.(m) === location)

  const result = items.filter((item) => {
    if (search && item.id !== searchId && !item.name.toLowerCase().includes(search)) return false
    if (slotTypes && !slotTypes.has(item.inventoryType)) return false
    if (armorSubclass !== undefined && (item.class !== 4 || item.subclass !== armorSubclass)) return false
    if (weaponMatches && !weaponMatches.some(([c, sc]) => item.class === c && item.subclass === sc)) return false
    if (item.quality < query.minQuality) return false
    if (query.minItemLevel !== undefined && item.itemLevel < query.minItemLevel) return false
    if (query.maxItemLevel !== undefined && item.itemLevel > query.maxItemLevel) return false
    if (query.minRequiredLevel !== undefined && item.requiredLevel < query.minRequiredLevel) return false
    if (query.maxRequiredLevel !== undefined && item.requiredLevel > query.maxRequiredLevel) return false
    for (const stat of query.stats) if (!item.stats[stat]) return false
    if (query.tag && (item.tag?.text ?? 'none') !== query.tag) return false
    if (sourceTypes || onLocation || query.difficulty !== undefined) {
      const match = item.sources.some(
        (s) =>
          (!sourceTypes || sourceTypes.has(s.type)) &&
          (!onLocation || onLocation(s.maps)) &&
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
