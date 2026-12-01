import { useMemo } from 'react'
import { ARMOR_TYPES, DIFFICULTY_LABELS, SLOTS, SOURCE_TYPE_LABELS, WEAPON_TYPES } from '../data/labels.ts'
import { QUALITY_NAMES, STAT_LABELS, type MapInfo, type SourceType, type StatKey } from '../data/schema.ts'
import { DEFAULT_QUERY, defaultDescending, LOCATION_GROUPS, type ItemQuery, type LocationGroup, type SortKey } from './query.ts'

interface Props {
  query: ItemQuery
  maps: MapInfo[]
  /** Stats that appear on at least one item, most common first. */
  availableStats: StatKey[]
  /** CoAC item categories present in the data, most common first. */
  tags: string[]
  /** Weapon type keys that at least one item has, so empty choices aren't offered. */
  weaponTypes: Set<string>
  onChange: (query: ItemQuery) => void
}

const LOCATION_GROUP_LABELS: Record<LocationGroup, string> = { dungeon: 'All dungeons', raid: 'All raids' }
const SOURCE_TYPES = Object.keys(SOURCE_TYPE_LABELS) as SourceType[]
const MAP_GROUPS: { type: MapInfo['type']; label: string }[] = [
  { type: 'world', label: 'World' },
  { type: 'dungeon', label: 'Dungeons' },
  { type: 'raid', label: 'Raids' },
  { type: 'battleground', label: 'Battlegrounds' },
]

function numberOrUndefined(value: string): number | undefined {
  return value === '' ? undefined : Number(value)
}

export function FilterPanel({ query, maps, availableStats, tags, weaponTypes, onChange }: Props) {
  const set = <K extends keyof ItemQuery>(key: K, value: ItemQuery[K]) => onChange({ ...query, [key]: value })
  const sortedMaps = useMemo(() => [...maps].sort((a, b) => a.name.localeCompare(b.name)), [maps])
  const unusedStats = availableStats.filter((s) => !query.stats.includes(s))

  return (
    <form className="filters" onSubmit={(e) => e.preventDefault()} role="search">
      <label className="field">
        <span>Search</span>
        <input
          type="search"
          value={query.search}
          placeholder="Name or item ID"
          onChange={(e) => set('search', e.target.value)}
        />
      </label>

      <label className="field">
        <span>Slot</span>
        <select value={query.slot} onChange={(e) => set('slot', e.target.value)}>
          <option value="">Any</option>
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
      </label>

      <div className="field-row">
        <label className="field">
          <span>Armor type</span>
          <select value={query.armorType} onChange={(e) => set('armorType', e.target.value)}>
            <option value="">Any</option>
            {ARMOR_TYPES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Weapon type</span>
          <select value={query.weaponType} onChange={(e) => set('weaponType', e.target.value)}>
            <option value="">Any</option>
            {WEAPON_TYPES.filter((t) => weaponTypes.has(t.key) || t.key === query.weaponType).map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Category</span>
          <select value={query.tag} onChange={(e) => set('tag', e.target.value)}>
            <option value="">Any</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
            <option value="none">No category</option>
          </select>
        </label>
        <label className="field">
          <span>Min quality</span>
        <select value={query.minQuality} onChange={(e) => set('minQuality', Number(e.target.value))}>
          {QUALITY_NAMES.slice(0, 6).map((name, q) => (
            <option key={q} value={q}>
              {q === 0 ? 'Any' : name}
            </option>
          ))}
          </select>
        </label>
      </div>

      <fieldset className="field-row">
        <legend>Item level</legend>
        <input
          type="number"
          inputMode="numeric"
          aria-label="Minimum item level"
          placeholder="Min"
          value={query.minItemLevel ?? ''}
          onChange={(e) => set('minItemLevel', numberOrUndefined(e.target.value))}
        />
        <input
          type="number"
          inputMode="numeric"
          aria-label="Maximum item level"
          placeholder="Max"
          value={query.maxItemLevel ?? ''}
          onChange={(e) => set('maxItemLevel', numberOrUndefined(e.target.value))}
        />
      </fieldset>

      <fieldset className="field-row">
        <legend>Required level</legend>
        <input
          type="number"
          inputMode="numeric"
          aria-label="Minimum required level"
          placeholder="Min"
          value={query.minRequiredLevel ?? ''}
          onChange={(e) => set('minRequiredLevel', numberOrUndefined(e.target.value))}
        />
        <input
          type="number"
          inputMode="numeric"
          aria-label="Maximum required level"
          placeholder="Max"
          value={query.maxRequiredLevel ?? ''}
          onChange={(e) => set('maxRequiredLevel', numberOrUndefined(e.target.value))}
        />
      </fieldset>

      <div className="field">
        <span>Has stats</span>
        {query.stats.length > 0 && (
          <ul className="chips">
            {query.stats.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  className="chip"
                  aria-label={`Remove ${STAT_LABELS[s]}`}
                  onClick={() => set('stats', query.stats.filter((x) => x !== s))}
                >
                  {STAT_LABELS[s]} ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <select
          value=""
          aria-label="Add a stat"
          onChange={(e) => e.target.value && set('stats', [...query.stats, e.target.value as StatKey])}
        >
          <option value="">Add a stat…</option>
          {unusedStats.map((s) => (
            <option key={s} value={s}>
              {STAT_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="field">
        <legend>Source</legend>
        <div className="checks">
          {SOURCE_TYPES.map((t) => (
            <label key={t} className="check">
              <input
                type="checkbox"
                checked={query.sourceTypes.includes(t)}
                onChange={(e) =>
                  set('sourceTypes', e.target.checked ? [...query.sourceTypes, t] : query.sourceTypes.filter((x) => x !== t))
                }
              />
              {SOURCE_TYPE_LABELS[t]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field-row">
        <label className="field">
          <span>Location</span>
          <select
            value={query.map ?? ''}
            onChange={(e) => {
              const v = e.target.value
              set('map', (LOCATION_GROUPS as readonly string[]).includes(v) ? (v as LocationGroup) : numberOrUndefined(v))
            }}
          >
            <option value="">Anywhere</option>
            {LOCATION_GROUPS.filter((g) => maps.some((m) => m.type === g)).map((g) => (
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
        </label>
        <label className="field">
          <span>Difficulty</span>
          <select
            value={query.difficulty ?? ''}
            onChange={(e) => set('difficulty', numberOrUndefined(e.target.value))}
          >
            <option value="">Any</option>
            {[0, 1].map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Sort by</span>
          <select
            value={query.sort}
            onChange={(e) => {
              const sort = e.target.value as SortKey
              onChange({ ...query, sort, descending: defaultDescending(sort) })
            }}
          >
            <option value="itemLevel">Item level</option>
            <option value="requiredLevel">Required level</option>
            <option value="quality">Quality</option>
            <option value="name">Name</option>
            <option value="source">Source</option>
            <option value="dps">Weapon DPS</option>
            <optgroup label="Stat">
              {availableStats.map((s) => (
                <option key={s} value={s}>
                  {STAT_LABELS[s]}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="field">
          <span>Order</span>
          <select value={query.descending ? 'desc' : 'asc'} onChange={(e) => set('descending', e.target.value === 'desc')}>
            <option value="desc">High to low</option>
            <option value="asc">Low to high</option>
          </select>
        </label>
      </div>

      <button type="button" className="button-secondary" onClick={() => onChange(DEFAULT_QUERY)}>
        Reset filters
      </button>
    </form>
  )
}
