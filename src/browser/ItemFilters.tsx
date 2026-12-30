import { useMemo, useState } from 'react'
import { ARMOR_TYPES, ITEM_CLASS_ARMOR, SLOTS, WEAPON_TYPES } from '../data/labels.ts'
import { STAT_LABELS, type Item, type MapInfo, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import { SOURCE_CATEGORIES, SOURCE_CATEGORY_LABELS, type SourceCategory } from '../items/sourceCategory.ts'
import { UpcomingMenu } from '../items/Upcoming.tsx'
import { groupStatKeys } from '../planner/statLines.ts'
import {
  LOCATION_GROUPS,
  RESISTANCE_STATS,
  type EffectFilter,
  type FilterStat,
  type ItemKind,
  type ItemQuery,
  type LocationGroup,
  type StatFilter,
} from './query.ts'

/** The choices the items on offer have, so empty ones aren't offered. */
export interface FilterOptions {
  categories: SourceCategory[]
  armorTypes: typeof ARMOR_TYPES
  /** The stats the items have, resistances included. */
  stats: FilterStat[]
  /** The kinds of special effect the items have, by trigger (0 on use, 1 on equip, 2 chance on hit). */
  effects: Set<number>
  /** The item browser's extras: the slot picker's slot is fixed. */
  weaponTypes?: Set<string>
  maps?: MapInfo[]
}

/** The sources, armor types, stats (their random rolls' too) and effects `items` have. */
export function filterOptions(
  items: Item[],
  categoryOf: (item: Item) => SourceCategory,
  variants?: (item: Item) => Pick<Item, 'stats' | 'resistances'>[],
): FilterOptions {
  const stats = new Set<FilterStat>()
  const effects = new Set<number>()
  const addStats = (form: Pick<Item, 'stats' | 'resistances'>) => {
    for (const k of Object.keys(form.stats) as StatKey[]) stats.add(k)
    for (const r of Object.keys(form.resistances ?? {})) stats.add(`${r}Resistance` as FilterStat)
  }
  for (const i of items) {
    addStats(i)
    for (const form of variants?.(i) ?? []) addStats(form)
    for (const sp of i.spells ?? []) effects.add(sp.trigger)
  }
  const present = new Set(items.map(categoryOf))
  return {
    categories: SOURCE_CATEGORIES.filter((c) => present.has(c)),
    stats: [...stats],
    effects,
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

/** A stat filter's name: the item stat's, or "Fire Resistance". */
export function filterStatLabel(key: FilterStat): string {
  return key in STAT_LABELS ? STAT_LABELS[key as StatKey] : key[0]!.toUpperCase() + key.slice(1).replace('Resistance', ' Resistance')
}

/** The stat filter's choices under the character sheet's headings, resistances last but for Other. */
function statChoices(keys: FilterStat[]): { title: string; keys: FilterStat[] }[] {
  const resistances = RESISTANCE_STATS.filter((k) => keys.includes(k))
  const groups: { title: string; keys: FilterStat[] }[] = groupStatKeys(keys.filter((k) => !k.endsWith('Resistance')) as StatKey[])
  if (resistances.length) {
    const other = groups.findIndex((g) => g.title === 'Other')
    groups.splice(other < 0 ? groups.length : other, 0, { title: 'Resistances', keys: resistances })
  }
  return groups
}

const KINDS: { key: ItemKind | ''; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'armor', label: 'Armor' },
  { key: 'weapon', label: 'Weapons' },
]

/** The special effect choices, with the trigger each needs (none for "any" and "none"). */
const EFFECTS: { key: EffectFilter; label: string; trigger?: number }[] = [
  { key: 'any', label: 'Has special effects' },
  { key: 'use', label: 'Use effects', trigger: 0 },
  { key: 'equip', label: 'Equip effects', trigger: 1 },
  { key: 'hit', label: 'Chance on hit effects', trigger: 2 },
  { key: 'none', label: 'No special effects' },
]

const LOCATION_GROUP_LABELS: Record<LocationGroup, string> = { dungeon: 'All dungeons', raid: 'All raids' }
const MAP_GROUPS: { type: MapInfo['type']; label: string }[] = [
  { type: 'world', label: 'World' },
  { type: 'dungeon', label: 'Dungeons' },
  { type: 'raid', label: 'Raids' },
  { type: 'battleground', label: 'Battlegrounds' },
]

/**
 * The item filters, shared by the item browser and the planner's slot picker: search, source, armor
 * type, required stats, special effects, item level, and for weapons DPS and speed. The browser adds
 * the Armor/Weapons toggle, slot, weapon type and location; its armor type shows under Armor only.
 */
export function ItemFilters({ query, onChange, options, weapons, browser = false, autoFocus }: Props) {
  const set = <K extends keyof ItemQuery>(key: K, value: ItemQuery[K]) => onChange({ ...query, [key]: value })
  const setStats = (stats: StatFilter[]) => set('stats', stats)
  const statGroups = useMemo(
    () => statChoices(options.stats.filter((k) => !query.stats.some((f) => f.key === k))),
    [options.stats, query.stats],
  )
  const effects = EFFECTS.filter(
    (e) => e.key === query.effect || (e.trigger === undefined ? options.effects.size > 0 : options.effects.has(e.trigger)),
  )
  /** The browser's toggle: a slot or type that doesn't belong under the new choice is cleared. */
  const setKind = (kind: ItemKind | '') =>
    onChange({
      ...query,
      kind,
      slot: SLOTS.find((s) => s.key === query.slot)?.group === kind ? query.slot : '',
      armorType: kind === 'armor' ? query.armorType : '',
      weaponType: kind === 'weapon' ? query.weaponType : '',
      ...(kind !== 'weapon' && { minDps: undefined, maxDps: undefined, minSpeed: undefined, maxSpeed: undefined }),
    })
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
      {browser && (
        <div className="segmented item-kind" role="group" aria-label="Armor or weapons">
          {KINDS.map((k) => (
            <button key={k.key} type="button" aria-pressed={query.kind === k.key} onClick={() => setKind(k.key)}>
              {k.label}
            </button>
          ))}
        </div>
      )}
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
          <select
            value={query.slot}
            onChange={(e) => {
              // A slot picked under All moves the toggle to its group.
              const slot = e.target.value
              onChange({ ...query, slot, kind: SLOTS.find((s) => s.key === slot)?.group ?? query.kind })
            }}
            aria-label="Slot"
          >
            <option value="">Any slot</option>
            {KINDS.filter((k) => k.key && (!query.kind || query.kind === k.key)).map((k) => (
              <optgroup key={k.key} label={k.label}>
                {SLOTS.filter((s) => s.group === k.key).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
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
        {options.armorTypes.length > 1 && (!browser || query.kind === 'armor') && (
          <select value={query.armorType} onChange={(e) => set('armorType', e.target.value)} aria-label="Armor type">
            <option value="">Any armor</option>
            {options.armorTypes.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        )}
        {browser && query.kind === 'weapon' && options.weaponTypes && options.weaponTypes.size > 0 && (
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
            const k = e.target.value as FilterStat
            if (k && !query.stats.some((f) => f.key === k)) setStats([...query.stats, { key: k }])
          }}
          aria-label="Add a stat the item must have"
        >
          <option value="">Add a stat…</option>
          {statGroups.map((g) => (
            <optgroup key={g.title} label={g.title}>
              {g.keys.map((k) => (
                <option key={k} value={k}>
                  {filterStatLabel(k)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select value={query.group} onChange={(e) => set('group', e.target.value as ItemQuery['group'])} aria-label="Group items">
          <option value="">No grouping</option>
          <option value="type">Group by type</option>
        </select>
        <div className="filter-with-cog">
          {effects.length > 0 && (
            <select value={query.effect} onChange={(e) => set('effect', e.target.value as EffectFilter | '')} aria-label="Special effects">
              <option value="">Special effects: any</option>
              {effects.map((e) => (
                <option key={e.key} value={e.key}>
                  {e.label}
                </option>
              ))}
            </select>
          )}
          <UpcomingMenu />
        </div>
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
            const label = filterStatLabel(f.key)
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
