import { useEffect, useMemo, useRef, useState } from 'react'
import { ARMOR_TYPES, ITEM_CLASS_ARMOR } from '../data/labels.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { type Item, type Proficiency, STAT_LABELS, type StatKey } from '../data/schema.ts'
import { type ItemScore, ItemList } from '../browser/ItemList.tsx'
import { DEFAULT_QUERY, defaultDescending, dps, filterItems, type SortKey } from '../browser/query.ts'
import { SOURCE_CATEGORIES, SOURCE_CATEGORY_LABELS, type SourceCategory, sourceCategory } from '../items/sourceCategory.ts'
import type { SourceSummary } from '../items/sourceSummary.ts'
import { Icon } from '../ui/icons.tsx'
import { canUse, type GearSlot } from './build.ts'
import { hasWeights, itemScore, type Weights } from './statLines.ts'

interface Props {
  slot: GearSlot
  items: Item[]
  classId?: number
  raceId?: number
  proficiency?: Proficiency
  equippedId?: number
  /** The character's stat weights: with any, the list scores items and sorts by score. */
  weights?: Weights
  sourceOf: (item: Item) => SourceSummary
  onPick: (item: Item | undefined) => void
  onClose: () => void
}

/** A min/max pair typed by the user; blank ends are open. */
type Range = { min: string; max: string }
const NO_RANGE: Range = { min: '', max: '' }

function inRange(value: number, range: Range): boolean {
  const min = Number(range.min)
  const max = Number(range.max)
  if (range.min !== '' && value < min) return false
  if (range.max !== '' && value > max) return false
  return true
}

/**
 * Picks an item for one gear slot: the items that fit the slot and that the class and race may use,
 * searchable, filterable and sortable. Shown in the middle of the character sheet, in place of the
 * stats.
 */
export function SlotPicker({ slot, items, classId, raceId, proficiency, equippedId, weights, sourceOf, onPick, onClose }: Props) {
  const { mapsById, itemsById } = useItemData()
  const [search, setSearch] = useState('')
  const [armorType, setArmorType] = useState('')
  const [category, setCategory] = useState<SourceCategory | ''>('')
  const [stats, setStats] = useState<StatKey[]>([])
  const [itemLevel, setItemLevel] = useState<Range>(NO_RANGE)
  const [weaponDps, setWeaponDps] = useState<Range>(NO_RANGE)
  const [speed, setSpeed] = useState<Range>(NO_RANGE)
  const scoring = hasWeights(weights)
  // By score when there are weights; else quality first, then item level: at the cap an epic of a
  // lower item level beats a blue.
  const [sort, setSort] = useState<SortKey>(scoring ? 'score' : 'tier')
  const [descending, setDescending] = useState(true)
  const weapons = slot.column === 'weapons'

  const fitting = useMemo(() => {
    const types = new Set(slot.inventoryTypes)
    // Only the top rank of an upgrade chain: an item that upgrades into another one here is left out.
    return items.filter(
      (i) =>
        types.has(i.inventoryType) &&
        canUse(i, classId, raceId, proficiency, slot.key) &&
        !(i.upgradesTo !== undefined && itemsById.has(i.upgradesTo)),
    )
  }, [items, itemsById, slot, classId, raceId, proficiency])
  const categoryOf = useMemo(() => {
    const cache = new Map<Item, SourceCategory>()
    return (i: Item) => {
      let c = cache.get(i)
      if (!c) cache.set(i, (c = sourceCategory(i, mapsById).category))
      return c
    }
  }, [mapsById])

  // Offer only the choices this slot's items have; stats most common first.
  const options = useMemo(() => {
    const statCounts = new Map<StatKey, number>()
    for (const i of fitting) for (const k of Object.keys(i.stats) as StatKey[]) statCounts.set(k, (statCounts.get(k) ?? 0) + 1)
    const present = new Set(fitting.map(categoryOf))
    return {
      categories: SOURCE_CATEGORIES.filter((c) => present.has(c)),
      stats: [...statCounts].sort((a, b) => b[1] - a[1]).map(([k]) => k),
      armorTypes: ARMOR_TYPES.filter((t) => fitting.some((i) => i.class === ITEM_CLASS_ARMOR && i.subclass === t.subclass)),
    }
  }, [fitting, categoryOf])

  const scoreOf = useMemo(() => {
    const cache = new Map<Item, number>()
    return (i: Item) => {
      let s = cache.get(i)
      if (s === undefined) cache.set(i, (s = weights ? itemScore(i, weights) : 0))
      return s
    }
  }, [weights])

  const results = useMemo(() => {
    const base = filterItems(
      fitting,
      {
        ...DEFAULT_QUERY,
        search,
        armorType,
        stats,
        ...(itemLevel.min !== '' && { minItemLevel: Number(itemLevel.min) }),
        ...(itemLevel.max !== '' && { maxItemLevel: Number(itemLevel.max) }),
        // Score sorts below, from the tier order (so equal scores keep it).
        sort: sort === 'score' ? 'tier' : sort,
        descending: sort === 'score' ? true : descending,
      },
      { sourceLabel: (i) => sourceOf(i).label },
    )
    if (sort === 'score') base.sort((a, b) => (descending ? scoreOf(b) - scoreOf(a) : scoreOf(a) - scoreOf(b)))
    return base.filter(
      (i) =>
        (!category || categoryOf(i) === category) &&
        (!weapons || (inRange(dps(i), weaponDps) && inRange((i.delay ?? 0) / 1000, speed))),
    )
  }, [fitting, search, armorType, stats, itemLevel, category, weaponDps, speed, weapons, sort, descending, sourceOf, categoryOf, scoreOf])

  const equipped = equippedId !== undefined ? itemsById.get(equippedId) : undefined
  const score = useMemo(() => {
    if (!scoring) return undefined
    const base = equipped ? scoreOf(equipped) : undefined
    return (i: Item): ItemScore => ({ value: scoreOf(i), ...(base !== undefined && { delta: scoreOf(i) - base }) })
  }, [scoring, equipped, scoreOf])

  const filtered =
    search || armorType || category || stats.length || [itemLevel, weaponDps, speed].some((r) => r.min || r.max)
  const clear = () => {
    setSearch('')
    setArmorType('')
    setCategory('')
    setStats([])
    setItemLevel(NO_RANGE)
    setWeaponDps(NO_RANGE)
    setSpeed(NO_RANGE)
  }

  // Esc goes back to the stats.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <section className="slot-picker" aria-label={`Choose ${slot.label}`}>
      <header className="slot-picker-head">
        <h2>{slot.label}</h2>
        {equippedId !== undefined && (
          <button type="button" className="button-warning" onClick={() => onPick(undefined)}>
            <Icon name="trash" /> Unequip
          </button>
        )}
        <button type="button" className="button-close" aria-label="Close and show the stats" title="Close (Esc)" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </header>
      <div className="slot-picker-filters">
        <input
          type="search"
          placeholder="Search by name or item ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search items"
          autoFocus
        />
        <select value={category} onChange={(e) => setCategory(e.target.value as SourceCategory | '')} aria-label="Source">
          <option value="">Any source</option>
          {options.categories.map((c) => (
            <option key={c} value={c}>
              {SOURCE_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        {options.armorTypes.length > 1 && (
          <select value={armorType} onChange={(e) => setArmorType(e.target.value)} aria-label="Armor type">
            <option value="">Any armor</option>
            {options.armorTypes.map((t) => (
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
            if (k && !stats.includes(k)) setStats([...stats, k])
          }}
          aria-label="Add a stat the item must have"
        >
          <option value="">Add a stat…</option>
          {options.stats
            .filter((k) => !stats.includes(k))
            .map((k) => (
              <option key={k} value={k}>
                {STAT_LABELS[k]}
              </option>
            ))}
        </select>
        {!weapons && <RangeInput label="Item level" value={itemLevel} onChange={setItemLevel} step={1} />}
      </div>
      {weapons && (
        // Weapons have three ranges: they get a row of their own.
        <div className="slot-picker-filters slot-picker-ranges">
          <RangeInput label="Item level" value={itemLevel} onChange={setItemLevel} step={1} />
          <RangeInput label="DPS" value={weaponDps} onChange={setWeaponDps} step={1} />
          <RangeInput label="Speed" value={speed} onChange={setSpeed} step={0.1} />
        </div>
      )}

      {stats.length > 0 && (
        <div className="slot-picker-tags">
          <ul className="filter-tags" aria-label="Required stats">
            {stats.map((k) => (
              <li key={k}>
                <button
                  type="button"
                  className="filter-tag"
                  onClick={() => setStats(stats.filter((s) => s !== k))}
                  aria-label={`Remove ${STAT_LABELS[k]}`}
                >
                  {STAT_LABELS[k]} <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="slot-picker-count">
        <span className="result-count">{results.length.toLocaleString()} items</span>
        {filtered && (
          <button type="button" className="link-button" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>

      <ItemList
        items={results}
        selectedId={equippedId}
        onSelect={(item) => onPick(item)}
        sourceOf={sourceOf}
        // The Item level column sorts by tier (quality, then item level).
        sort={sort === 'tier' ? 'itemLevel' : sort}
        descending={descending}
        onSort={(clicked) => {
          const key = clicked === 'itemLevel' ? 'tier' : clicked
          setDescending(key === sort ? !descending : defaultDescending(key))
          setSort(key)
        }}
        showStats={false}
        externalLinks
        score={score}
      />
    </section>
  )
}

/** A labelled min–max pair of number inputs. */
function RangeInput({
  label,
  value,
  onChange,
  step,
}: {
  label: string
  value: Range
  onChange: (r: Range) => void
  step: number
}) {
  return (
    <fieldset className="range-input">
      <legend>{label}</legend>
      <input
        type="number"
        min={0}
        step={step}
        placeholder="Min"
        value={value.min}
        onChange={(e) => onChange({ ...value, min: e.target.value })}
        aria-label={`Minimum ${label.toLowerCase()}`}
      />
      <span aria-hidden="true">–</span>
      <input
        type="number"
        min={0}
        step={step}
        placeholder="Max"
        value={value.max}
        onChange={(e) => onChange({ ...value, max: e.target.value })}
        aria-label={`Maximum ${label.toLowerCase()}`}
      />
    </fieldset>
  )
}
