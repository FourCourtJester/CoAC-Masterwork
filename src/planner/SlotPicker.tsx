import { useEffect, useMemo, useRef, useState } from 'react'
import { ARMOR_TYPES, ITEM_CLASS_ARMOR, SOURCE_TYPE_LABELS } from '../data/labels.ts'
import { type Item, type SourceType, STAT_LABELS, type StatKey } from '../data/schema.ts'
import { ItemList } from '../browser/ItemList.tsx'
import { DEFAULT_QUERY, defaultDescending, filterItems, type SortKey } from '../browser/query.ts'
import type { SourceSummary } from '../items/sourceSummary.ts'
import type { Proficiency } from '../data/schema.ts'
import { canUse, type GearSlot } from './build.ts'

interface Props {
  slot: GearSlot
  items: Item[]
  classId?: number
  raceId?: number
  proficiency?: Proficiency
  equippedId?: number
  sourceOf: (item: Item) => SourceSummary
  onPick: (item: Item | undefined) => void
  onClose: () => void
}

/**
 * Picks an item for one gear slot: the items that fit the slot and that the class and race may use,
 * searchable and sortable like the item browser. Shown in the middle of the character sheet, in
 * place of the stats.
 */
export function SlotPicker({ slot, items, classId, raceId, proficiency, equippedId, sourceOf, onPick, onClose }: Props) {
  const [search, setSearch] = useState('')
  const [armorType, setArmorType] = useState('')
  const [source, setSource] = useState<SourceType | ''>('')
  const [stat, setStat] = useState<StatKey | ''>('')
  const [tag, setTag] = useState('')
  const [minItemLevel, setMinItemLevel] = useState('')
  const [sort, setSort] = useState<SortKey>('itemLevel')
  const [descending, setDescending] = useState(true)

  const fitting = useMemo(() => {
    const types = new Set(slot.inventoryTypes)
    return items.filter((i) => types.has(i.inventoryType) && canUse(i, classId, raceId, proficiency, slot.key))
  }, [items, slot, classId, raceId, proficiency])
  const hasArmorTypes = fitting.some((i) => i.class === ITEM_CLASS_ARMOR && i.subclass >= 1 && i.subclass <= 4)
  // Offer only the choices this slot's items have, most common first.
  const options = useMemo(() => {
    const count = <K,>(keys: (i: Item) => K[]) => {
      const m = new Map<K, number>()
      for (const i of fitting) for (const k of new Set(keys(i))) m.set(k, (m.get(k) ?? 0) + 1)
      return [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k)
    }
    return {
      sources: count((i) => i.sources.map((s) => s.type)),
      stats: count((i) => Object.keys(i.stats) as StatKey[]),
      tags: count((i) => (i.tag ? [i.tag.text] : [])),
    }
  }, [fitting])
  const results = useMemo(
    () =>
      filterItems(
        fitting,
        {
          ...DEFAULT_QUERY,
          search,
          armorType,
          sourceTypes: source ? [source] : [],
          stats: stat ? [stat] : [],
          tag,
          ...(Number(minItemLevel) > 0 && { minItemLevel: Number(minItemLevel) }),
          sort,
          descending,
        },
        { sourceLabel: (i) => sourceOf(i).label },
      ),
    [fitting, search, armorType, source, stat, tag, minItemLevel, sort, descending, sourceOf],
  )
  const filtered = armorType || source || stat || tag || minItemLevel || search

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
        <button type="button" className="button-secondary" onClick={onClose}>
          Back to stats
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
        {hasArmorTypes && (
          <select value={armorType} onChange={(e) => setArmorType(e.target.value)} aria-label="Armor type">
            <option value="">Any armor</option>
            {ARMOR_TYPES.filter((t) => fitting.some((i) => i.class === ITEM_CLASS_ARMOR && i.subclass === t.subclass)).map(
              (t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ),
            )}
          </select>
        )}
        <select value={source} onChange={(e) => setSource(e.target.value as SourceType | '')} aria-label="Source">
          <option value="">Any source</option>
          {options.sources.map((s) => (
            <option key={s} value={s}>
              {SOURCE_TYPE_LABELS[s]}
            </option>
          ))}
        </select>
        <select value={stat} onChange={(e) => setStat(e.target.value as StatKey | '')} aria-label="Has stat">
          <option value="">Any stats</option>
          {options.stats.map((s) => (
            <option key={s} value={s}>
              Has {STAT_LABELS[s]}
            </option>
          ))}
        </select>
        {options.tags.length > 0 && (
          <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Category">
            <option value="">Any category</option>
            {options.tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}
        <input
          type="number"
          className="slot-picker-ilvl"
          min={1}
          placeholder="Min item level"
          value={minItemLevel}
          onChange={(e) => setMinItemLevel(e.target.value)}
          aria-label="Minimum item level"
        />
        {filtered && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setSearch('')
              setArmorType('')
              setSource('')
              setStat('')
              setTag('')
              setMinItemLevel('')
            }}
          >
            Clear
          </button>
        )}
        {equippedId !== undefined && (
          <button type="button" className="button-secondary" onClick={() => onPick(undefined)}>
            Unequip
          </button>
        )}
      </div>
      <p className="result-count">{results.length.toLocaleString()} items</p>
      <ItemList
        items={results}
        selectedId={equippedId}
        onSelect={(item) => onPick(item)}
        sourceOf={sourceOf}
        sort={sort}
        descending={descending}
        onSort={(key) => {
          setDescending(key === sort ? !descending : defaultDescending(key))
          setSort(key)
        }}
        showStats={false}
      />
    </section>
  )
}
