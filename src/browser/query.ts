/**
 * Item browser query: the filters and sort order, how they map to the URL, and how they apply to
 * the item list. Kept free of React so it can be tested directly.
 */
import { ARMOR_TYPES, LEGACY_SLOTS, SLOTS, WEAPON_TYPES, itemTypeGroup } from '../data/labels.ts'
import { RESISTANCES, SPELL_STAT_KEYS, STAT_KEYS, type Item, type ItemSource, type MapInfo, type Resistance, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import { SOURCE_CATEGORIES, type SourceCategory } from '../items/sourceCategory.ts'

/** Location groups the Location filter offers besides single maps. */
export const LOCATION_GROUPS = ['dungeon', 'raid'] as const
export type LocationGroup = (typeof LOCATION_GROUPS)[number]

/** The browser's top-level split: armour (jewellery and cloaks included) or weapons (shields too). */
export type ItemKind = 'armor' | 'weapon'
const ITEM_KINDS: readonly string[] = ['armor', 'weapon']

/**
 * Special effects an item must have: any, one kind (by the spell's trigger: on use, on equip,
 * chance on hit), or none at all.
 */
export const EFFECT_FILTERS = ['any', 'use', 'equip', 'hit', 'none'] as const
export type EffectFilter = (typeof EFFECT_FILTERS)[number]
const EFFECT_TRIGGERS: Partial<Record<EffectFilter, number>> = { use: 0, equip: 1, hit: 2 }

/**
 * A stat the stat filters offer: an item stat, a resistance ("fireResistance"), or armor, which the
 * Enchants and Consumables pages offer and the items don't (nearly every piece has some).
 */
export type FilterStat = StatKey | `${Resistance}Resistance` | 'armor'
export const RESISTANCE_STATS = RESISTANCES.map((r) => `${r}Resistance` as const)

/** What the stat filters look at: an item, one of its rolls, an enchant, or what a consumable gives. */
export type StatForm = Pick<Item, 'stats' | 'resistances' | 'armor'>

/** How much of a filter stat an item (or one of its rolls) has. */
export function filterStatValue(item: StatForm, key: FilterStat): number {
  if (key === 'armor') return item.armor ?? 0
  if (key.endsWith('Resistance')) return item.resistances?.[key.slice(0, -'Resistance'.length) as Resistance] ?? 0
  return item.stats[key as StatKey] ?? 0
}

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

/**
 * The filters, shared by the item browser and the planner's slot picker (which fixes the slot and
 * leaves out the rest of the browser's extras).
 */
export interface ItemQuery {
  search: string
  /** The item browser's Armor/Weapons toggle; the slot and type filters below sit under it. */
  kind: ItemKind | ''
  /** A key of SLOTS ("head", "one-hand", "ranged"...). */
  slot: string
  /** A key of ARMOR_TYPES ("cloth", "plate"...). */
  armorType: string
  /** A key of WEAPON_TYPES ("sword", "shield"...). */
  weaponType: string
  /** Where the item comes from, as the slot picker groups it (Worldforged, Dungeon, Raid...). */
  category: SourceCategory | ''
  /** Where the item must be obtainable: a map ID, or every map of a kind ("dungeon", "raid"). */
  map?: number | LocationGroup
  minItemLevel?: number
  maxItemLevel?: number
  /** Weapon damage per second; items without damage are left out by either end. */
  minDps?: number
  maxDps?: number
  /** Weapon speed in seconds. */
  minSpeed?: number
  maxSpeed?: number
  /** Items must have every included stat and none of the excluded, in the order they were added. */
  stats: StatFilter[]
  effect: EffectFilter | ''
  /** `type`: items under a heading per slot and weapon or armor type, sorted within each. */
  group: '' | 'type'
  sort: SortKey
  descending: boolean
}

/** A stat an item must have, or with `exclude`, must not. */
export interface StatFilter {
  key: FilterStat
  exclude?: boolean
}

export const DEFAULT_QUERY: ItemQuery = {
  search: '',
  kind: '',
  slot: '',
  armorType: '',
  weaponType: '',
  category: '',
  stats: [],
  effect: '',
  group: '',
  // Quality first, then item level: at the cap an epic of a lower item level beats a blue.
  sort: 'tier',
  descending: true,
}

const STAT_KEY_SET = new Set<string>([...Object.values(STAT_KEYS), ...SPELL_STAT_KEYS])
const FILTER_STAT_SET = new Set<string>([...STAT_KEY_SET, ...RESISTANCE_STATS, 'armor'])
const SORT_KEYS = new Set<string>(['itemLevel', 'tier', 'name', 'requiredLevel', 'quality', 'dps', 'source', ...STAT_KEY_SET])

/** Sorts where low-to-high reads naturally (A to Z) start ascending; numbers start high to low. */
export function defaultDescending(key: SortKey): boolean {
  return key !== 'name' && key !== 'source'
}
const CATEGORY_KEYS = new Set<string>(SOURCE_CATEGORIES)

function optionalNumber(value: string | null): number | undefined {
  if (value === null || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

function list(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : []
}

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

/**
 * Reads a query from URL search params. Unknown or malformed values fall back to defaults.
 *
 * The slot and type filters sit under the Armor/Weapons toggle: links from before it imply the
 * toggle from the slot or type, and a filter that doesn't belong under the toggle is dropped
 * (armor types under Weapons, DPS under Armor), so nothing hidden narrows the list.
 */
export function parseQuery(params: URLSearchParams): ItemQuery {
  const sort = params.get('sort') ?? DEFAULT_QUERY.sort
  const rawSlot = params.get('slot') ?? ''
  const slot = LEGACY_SLOTS[rawSlot] ?? rawSlot
  const slotGroup = SLOTS.find((s) => s.key === slot)?.group
  const legacy = legacyType(params.get('type'))
  const armorType = params.get('armor') ?? legacy.armorType ?? ''
  const weaponType = params.get('weapon') ?? legacy.weaponType ?? ''
  const rawKind = params.get('kind') ?? ''
  const kind: ItemQuery['kind'] = ITEM_KINDS.includes(rawKind)
    ? (rawKind as ItemKind)
    : (slotGroup ?? (WEAPON_KEYS.has(weaponType) ? 'weapon' : ARMOR_KEYS.has(armorType) ? 'armor' : ''))
  const weapon = kind === 'weapon'
  const effect = params.get('effect') ?? ''
  return {
    search: params.get('q') ?? '',
    kind,
    slot: slotGroup && slotGroup === kind ? slot : '',
    armorType: kind === 'armor' && ARMOR_KEYS.has(armorType) ? armorType : '',
    weaponType: weapon && WEAPON_KEYS.has(weaponType) ? weaponType : '',
    category: CATEGORY_KEYS.has(params.get('from') ?? '') ? (params.get('from') as SourceCategory) : '',
    map: parseLocation(params.get('map')),
    minItemLevel: optionalNumber(params.get('ilvl_min')),
    maxItemLevel: optionalNumber(params.get('ilvl_max')),
    minDps: weapon ? optionalNumber(params.get('dps_min')) : undefined,
    maxDps: weapon ? optionalNumber(params.get('dps_max')) : undefined,
    minSpeed: weapon ? optionalNumber(params.get('speed_min')) : undefined,
    maxSpeed: weapon ? optionalNumber(params.get('speed_max')) : undefined,
    stats: parseStatFilters(params.get('stats')),
    effect: (EFFECT_FILTERS as readonly string[]).includes(effect) ? (effect as EffectFilter) : '',
    group: params.get('group') === 'type' ? 'type' : '',
    sort: (SORT_KEYS.has(sort) ? sort : DEFAULT_QUERY.sort) as SortKey,
    descending: params.get('dir') !== 'asc',
  }
}

/** Stats from a link: `agility,-spirit` needs Agility and no Spirit. Unknown and repeated stats are dropped. */
export function parseStatFilters(text: string | null): StatFilter[] {
  const out: StatFilter[] = []
  for (const part of list(text)) {
    const exclude = part.startsWith('-')
    const key = exclude ? part.slice(1) : part
    if (FILTER_STAT_SET.has(key) && !out.some((f) => f.key === key)) out.push({ key: key as FilterStat, ...(exclude && { exclude }) })
  }
  return out
}

/** Stat filters as a link has them; see `parseStatFilters`. */
export function serializeStatFilters(filters: StatFilter[]): string {
  return filters.map((f) => (f.exclude ? '-' : '') + f.key).join(',')
}

/** Writes a query to URL search params, leaving out defaults so URLs stay short. */
export function serializeQuery(query: ItemQuery): URLSearchParams {
  const p = new URLSearchParams()
  if (query.search) p.set('q', query.search)
  if (query.kind) p.set('kind', query.kind)
  if (query.slot) p.set('slot', query.slot)
  if (query.armorType) p.set('armor', query.armorType)
  if (query.weaponType) p.set('weapon', query.weaponType)
  if (query.category) p.set('from', query.category)
  if (query.map !== undefined) p.set('map', String(query.map))
  const range = (key: string, v: number | undefined) => v !== undefined && p.set(key, String(v))
  range('ilvl_min', query.minItemLevel)
  range('ilvl_max', query.maxItemLevel)
  range('dps_min', query.minDps)
  range('dps_max', query.maxDps)
  range('speed_min', query.minSpeed)
  range('speed_max', query.maxSpeed)
  if (query.stats.length) p.set('stats', serializeStatFilters(query.stats))
  if (query.effect) p.set('effect', query.effect)
  if (query.group) p.set('group', query.group)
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

/**
 * Whether a name matches the search: every word of it is in the name, in any order. "blade lord"
 * finds "Bracers of the Blade Lord".
 */
export function matchesSearch(name: string, search: string): boolean {
  const lower = name.toLowerCase()
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => lower.includes(word))
}

/** Whether stats pass the stat filters: every included stat there, no excluded one. */
export function matchesStatFilters(item: StatForm, filters: StatFilter[]): boolean {
  return filters.every((f) => !filterStatValue(item, f.key) === !!f.exclude)
}

export interface FilterContext {
  /**
   * The forms an item comes in, for the stat filters and the search: an item with random rolls
   * with each roll's stats added and its suffix in the name. Empty or unset for an item that only
   * comes as it is.
   */
  variants?: (item: Item) => (StatForm & Pick<Item, 'name'>)[]
  /** The text the "source" sort orders by (the list's source column). */
  sourceLabel?: (item: Item) => string
  /** What kind of place a map is, for location groups ("All dungeons"). */
  mapType?: (map: number) => MapInfo['type'] | undefined
  /** Where an item comes from, for the Source filter. */
  category?: (item: Item) => SourceCategory
  /** More sources an item has than its own, for the location filter: what the previewed phase adds. */
  addedSources?: (item: Item) => ItemSource[] | undefined
}

/** Whether any filter is set (the slot picker's fixed slot aside). */
export function hasFilters(query: ItemQuery): boolean {
  return (
    !!(query.search || query.kind || query.slot || query.armorType || query.weaponType || query.category || query.effect) ||
    query.stats.length > 0 ||
    [query.map, query.minItemLevel, query.maxItemLevel, query.minDps, query.maxDps, query.minSpeed, query.maxSpeed].some(
      (v) => v !== undefined,
    )
  )
}

/** Keeps the grouping and sort and clears every filter. */
export function clearFilters(query: ItemQuery): ItemQuery {
  return { ...DEFAULT_QUERY, group: query.group, sort: query.sort, descending: query.descending }
}

function inRange(value: number, min: number | undefined, max: number | undefined): boolean {
  return (min === undefined || value >= min) && (max === undefined || value <= max)
}

/** Filters and sorts the items. */
export function filterItems(items: Item[], query: ItemQuery, ctx: FilterContext = {}): Item[] {
  const sourceLabel = ctx.sourceLabel ?? (() => '')
  const search = query.search.trim().toLowerCase()
  const searchId = /^\d+$/.test(search) ? Number(search) : undefined
  const slotTypes = query.slot ? new Set(SLOTS.find((s) => s.key === query.slot)?.inventoryTypes ?? []) : undefined
  const kindTypes = query.kind ? new Set(SLOTS.filter((s) => s.group === query.kind).flatMap((s) => s.inventoryTypes)) : undefined
  const trigger = query.effect ? EFFECT_TRIGGERS[query.effect] : undefined
  const armorSubclass = ARMOR_TYPES.find((t) => t.key === query.armorType)?.subclass
  const weaponMatches = WEAPON_TYPES.find((t) => t.key === query.weaponType)?.matches
  const location = query.map
  const onLocation =
    location === undefined
      ? undefined
      : typeof location === 'number'
        ? (maps: number[]) => maps.includes(location)
        : (maps: number[]) => maps.some((m) => ctx.mapType?.(m) === location)

  const result = items.filter((item) => {
    // An item with random rolls passes when one of its rolls does. The search counts a roll's
    // suffix ("blade lord" finds the crafts that can roll "of the Blade Lord"); the stat filters,
    // its stats (crafted boots that can roll Haste show under Haste, and under "no Spirit" while a
    // roll leaves Spirit out). Both have to hold for the same roll.
    const named = !search || item.id === searchId || matchesSearch(item.name, search)
    if (!named || query.stats.length) {
      const forms = ctx.variants?.(item)
      const passes = (form: Pick<Item, 'name' | 'stats' | 'resistances'>) =>
        (named || matchesSearch(form.name, search)) && matchesStatFilters(form, query.stats)
      if (!(forms?.length ? forms : [item]).some(passes)) return false
    }
    if (kindTypes && !kindTypes.has(item.inventoryType)) return false
    if (slotTypes && !slotTypes.has(item.inventoryType)) return false
    if (armorSubclass !== undefined && (item.class !== 4 || item.subclass !== armorSubclass)) return false
    if (weaponMatches && !weaponMatches.some(([c, sc]) => item.class === c && item.subclass === sc)) return false
    if (!inRange(item.itemLevel, query.minItemLevel, query.maxItemLevel)) return false
    if (query.minDps !== undefined || query.maxDps !== undefined) {
      if (!dps(item) || !inRange(dps(item), query.minDps, query.maxDps)) return false
    }
    if (query.minSpeed !== undefined || query.maxSpeed !== undefined) {
      if (!item.delay || !inRange(item.delay / 1000, query.minSpeed, query.maxSpeed)) return false
    }
    if (query.effect) {
      const spells = item.spells ?? []
      const has = trigger === undefined ? spells.length > 0 : spells.some((s) => s.trigger === trigger)
      if (has !== (query.effect !== 'none')) return false
    }
    if (query.category && ctx.category?.(item) !== query.category) return false
    if (onLocation && ![...item.sources, ...(ctx.addedSources?.(item) ?? [])].some((s) => onLocation(s.maps))) return false
    return true
  })

  const dir = query.descending ? -1 : 1
  const labels = new Map<Item, string | number>()
  const value = (item: Item) => {
    let v = labels.get(item)
    if (v === undefined) labels.set(item, (v = sortValue(item, query.sort, sourceLabel)))
    return v
  }
  const groups = new Map<Item, number>()
  const group = (item: Item) => {
    let g = groups.get(item)
    if (g === undefined) groups.set(item, (g = itemTypeGroup(item).rank))
    return g
  }
  return result.sort((a, b) => {
    // Grouped, each type keeps together, in the order of the slots: one-hand before two-hand.
    if (query.group === 'type' && group(a) !== group(b)) return group(a) - group(b)
    const va = value(a)
    const vb = value(b)
    if (va < vb) return -dir
    if (va > vb) return dir
    // Stable, predictable tie-break: higher item level first, then name.
    return b.itemLevel - a.itemLevel || a.name.localeCompare(b.name)
  })
}
