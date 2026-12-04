import { useMemo, useState } from 'react'
import { ARMOR_TYPES, ITEM_CLASS_ARMOR, SLOTS, WEAPON_TYPES } from '../data/labels.ts'
import { STAT_LABELS, type Item, type MapInfo, type StatKey } from '../data/schema.ts'
import { SOURCE_CATEGORIES, SOURCE_CATEGORY_LABELS, type SourceCategory } from '../items/sourceCategory.ts'
import { groupStatKeys } from '../planner/statLines.ts'
import { LOCATION_GROUPS, type ItemQuery, type LocationGroup, type StatFilter } from './query.ts'

/** The choices the items on offer have, so empty ones aren't offered. */
export interface FilterOptions {
  categories: SourceCategory[]
  armorTypes: typeof ARMOR_TYPES
  /** The stats the items have. */
  stats: StatKey[]
  /** The item browser's extras: the slot picker's slot is fixed. */
  weaponTypes?: Set<string>
  maps?: MapInfo[]
}

/** The sources, armor types and stats `items` have. */
export function filterOptions(items: Item[], categoryOf: (item: Item) => SourceCategory): FilterOptions {
  const stats = new Set<StatKey>()
  for (const i of items) for (const k of Object.keys(i.stats) as StatKey[]) stats.add(k)
  const present = new Set(items.map(categoryOf))
  return {
    categories: SOURCE_CATEGORIES.filter((c) => present.has(c)),
    stats: [...stats],
    armorTypes: ARMOR_TYPES.filter((t) => items.some((i) => i.class === ITEM_CLASS_ARMOR && i.subclass === t.subclass)),
  }
}

interface Props {
  query: ItemQuery
  onChange: (query: ItemQuery) => void
  options: FilterOptions
  /** Show the weapon ranges (DPS, speed) on a row of their own. */
  weapons: boolean
  /** The item browser lets you pick the slot, weapon type and location. */
  browser?: boolean
  autoFocus?: boolean
}

const LOCATION_GROUP_LABELS: Record<LocationGroup, string> = { dungeon: 'All dungeons', raid: 'All raids' }
const MAP_GROUPS: { type: MapInfo['type']; label: string }[] = [
  { type: 'world', label: 'World' },
  { type: 'dungeon', label: 'Dungeons' },
  { type: 'raid', label: 'Raids' },
  { type: 'battleground', label: 'Battlegrounds' },
]

/**
 * The item filters, shared by the item browser and the planner's slot picker: search, source, armor
 * type, required stats, item level, and for weapons DPS and speed. The browser adds slot, weapon
 * type and location.
 */
export function ItemFilters({ query, onChange, options, weapons, browser = false, autoFocus }: Props) {
  const set = <K extends keyof ItemQuery>(key: K, value: ItemQuery[K]) => onChange({ ...query, [key]: value })
  const setStats = (stats: StatFilter[]) => set('stats', stats)
  const statGroups = useMemo(
    () => groupStatKeys(options.stats.filter((k) => !query.stats.some((f) => f.key === k))),
    [options.stats, query.stats],
  )
  const sortedMaps = useMemo(() => [...(options.maps ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [options.maps])
  const range =
    (min: 'minItemLevel' | 'minDps' | 'minSpeed', max: 'maxItemLevel' | 'maxDps' | 'maxSpeed') =>
    (lo: number | undefined, hi: number | undefined) =>
      onChange({ ...query, [min]: lo, [max]: hi })

  const itemLevel = (
    <RangeInput label="Item level" min={query.minItemLevel} max={query.maxItemLevel} onChange={range('minItemLevel', 'maxItemLevel')} step={1} />
  )

  return (
    <div className={`item-filters${browser ? ' item-filters-browser' : ''}`}>
      <div className="item-filters-row">
        <input
          type="search"
          placeholder="Search by name or item ID"
          value={query.search}
          onChange={(e) => set('search', e.target.value)}
          aria-label="Search items"
          autoFocus={autoFocus}
        />
        {browser && (
          <select value={query.slot} onChange={(e) => set('slot', e.target.value)} aria-label="Slot">
            <option value="">Any slot</option>
            <optgroup label="Armor">
              {SLOTS.filter((s) => s.group === 'armor').map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Weapons">
              {SLOTS.filter((s) => s.group === 'weapon').map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          </select>
        )}
        <select value={query.category} onChange={(e) => set('category', e.target.value as SourceCategory | '')} aria-label="Source">
          <option value="">Any source</option>
          {options.categories.map((c) => (
            <option key={c} value={c}>
              {SOURCE_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        {browser && (
          <select
            value={query.map ?? ''}
            onChange={(e) => {
              const v = e.target.value
              set('map', (LOCATION_GROUPS as readonly string[]).includes(v) ? (v as LocationGroup) : v === '' ? undefined : Number(v))
            }}
            aria-label="Location"
          >
            <option value="">Anywhere</option>
            {LOCATION_GROUPS.filter((g) => sortedMaps.some((m) => m.type === g)).map((g) => (
              <option key={g} value={g}>
                {LOCATION_GROUP_LABELS[g]}
              </option>
            ))}
            {MAP_GROUPS.map((g) => {
              const group = sortedMaps.filter((m) => m.type === g.type)
              return group.length ? (
                <optgroup key={g.type} label={g.label}>
                  {group.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ) : null
            })}
          </select>
        )}
        {options.armorTypes.length > 1 && (
          <select value={query.armorType} onChange={(e) => set('armorType', e.target.value)} aria-label="Armor type">
            <option value="">Any armor</option>
            {options.armorTypes.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        )}
        {browser && options.weaponTypes && options.weaponTypes.size > 0 && (
          <select value={query.weaponType} onChange={(e) => set('weaponType', e.target.value)} aria-label="Weapon type">
            <option value="">Any weapon</option>
            {WEAPON_TYPES.filter((t) => options.weaponTypes!.has(t.key) || t.key === query.weaponType).map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        )}
        <select
          value=""
          onChange={(e) => {
            const k = e.target.value as StatKey
            if (k && !query.stats.some((f) => f.key === k)) setStats([...query.stats, { key: k }])
          }}
          aria-label="Add a stat the item must have"
        >
          <option value="">Add a stat…</option>
          {statGroups.map((g) => (
            <optgroup key={g.title} label={g.title}>
              {g.keys.map((k) => (
                <option key={k} value={k}>
                  {STAT_LABELS[k]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {!weapons && itemLevel}
      </div>
      {weapons && (
        // Weapons have three ranges: they get a row of their own.
        <div className="item-filters-row item-filters-ranges">
          {itemLevel}
          <RangeInput label="DPS" min={query.minDps} max={query.maxDps} onChange={range('minDps', 'maxDps')} step={1} />
          <RangeInput label="Speed" min={query.minSpeed} max={query.maxSpeed} onChange={range('minSpeed', 'maxSpeed')} step={0.1} />
        </div>
      )}
      {query.stats.length > 0 && (
        // Click a stat to flip it between needed and excluded; × takes it off.
        <ul className="filter-tags" aria-label="Stat filters">
          {query.stats.map((f) => {
            const label = STAT_LABELS[f.key]
            return (
              <li key={f.key} className={`filter-tag${f.exclude ? ' filter-tag-exclude' : ''}`}>
                <button
                  type="button"
                  onClick={() =>
                    setStats(query.stats.map((g) => (g.key === f.key ? { key: g.key, ...(!f.exclude && { exclude: true }) } : g)))
                  }
                  aria-pressed={!!f.exclude}
                  title={f.exclude ? `Items without ${label}. Click to need it instead.` : `Items with ${label}. Click to exclude it instead.`}
                >
                  {f.exclude ? `− ${label}` : label}
                </button>
                <button
                  type="button"
                  className="filter-tag-remove"
                  onClick={() => setStats(query.stats.filter((g) => g.key !== f.key))}
                  aria-label={`Remove ${label}`}
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/**
 * A labelled min–max pair of number inputs. The text is kept as typed ("1." on the way to "1.5");
 * blank ends are open.
 */
function RangeInput({
  label,
  min,
  max,
  onChange,
  step,
}: {
  label: string
  min?: number
  max?: number
  onChange: (min: number | undefined, max: number | undefined) => void
  step: number
}) {
  const [text, setText] = useState({ min: min?.toString() ?? '', max: max?.toString() ?? '' })
  // Follow a change from outside (Clear filters) that the text doesn't already say.
  const [seen, setSeen] = useState({ min, max })
  if (seen.min !== min || seen.max !== max) {
    setSeen({ min, max })
    const next = { ...text }
    if (read(text.min) !== min) next.min = min?.toString() ?? ''
    if (read(text.max) !== max) next.max = max?.toString() ?? ''
    if (next.min !== text.min || next.max !== text.max) setText(next)
  }
  const edit = (end: 'min' | 'max', value: string) => {
    const next = { ...text, [end]: value }
    setText(next)
    const lo = read(next.min)
    const hi = read(next.max)
    if (lo !== min || hi !== max) onChange(lo, hi)
  }
  return (
    <fieldset className="range-input">
      <legend>{label}</legend>
      <input
        type="number"
        min={0}
        step={step}
        placeholder="Min"
        value={text.min}
        onChange={(e) => edit('min', e.target.value)}
        aria-label={`Minimum ${label.toLowerCase()}`}
      />
      <span aria-hidden="true">–</span>
      <input
        type="number"
        min={0}
        step={step}
        placeholder="Max"
        value={text.max}
        onChange={(e) => edit('max', e.target.value)}
        aria-label={`Maximum ${label.toLowerCase()}`}
      />
    </fieldset>
  )
}

function read(text: string): number | undefined {
  if (text.trim() === '') return undefined
  const n = Number(text)
  return Number.isFinite(n) ? n : undefined
}
