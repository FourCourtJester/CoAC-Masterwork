import { useEffect, useMemo, useRef, useState } from 'react'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { Item, Proficiency } from '../data/schema.ts'
import { type ItemScore, ItemList } from '../browser/ItemList.tsx'
import { filterOptions, ItemFilters } from '../browser/ItemFilters.tsx'
import { clearFilters, DEFAULT_QUERY, defaultDescending, filterItems, hasFilters, type ItemQuery } from '../browser/query.ts'
import { type SourceCategory, sourceCategory } from '../items/sourceCategory.ts'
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

/**
 * Picks an item for one gear slot: the items that fit the slot and that the class and race may use,
 * searchable, filterable and sortable. Shown in the middle of the character sheet, in place of the
 * stats.
 */
export function SlotPicker({ slot, items, classId, raceId, proficiency, equippedId, weights, sourceOf, onPick, onClose }: Props) {
  const { mapsById, itemsById } = useItemData()
  const scoring = hasWeights(weights)
  // By score when there are weights; else quality first, then item level: at the cap an epic of a
  // lower item level beats a blue.
  const [query, setQuery] = useState<ItemQuery>({ ...DEFAULT_QUERY, sort: scoring ? 'score' : 'tier' })
  const { sort, descending } = query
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
  const options = useMemo(() => filterOptions(fitting, categoryOf), [fitting, categoryOf])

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
      // Score sorts below, from the tier order (so equal scores keep it).
      { ...query, ...(sort === 'score' && { sort: 'tier' as const, descending: true }) },
      { sourceLabel: (i) => sourceOf(i).label, category: categoryOf },
    )
    if (sort === 'score') base.sort((a, b) => (descending ? scoreOf(b) - scoreOf(a) : scoreOf(a) - scoreOf(b)))
    return base
  }, [fitting, query, sort, descending, sourceOf, categoryOf, scoreOf])

  const equipped = equippedId !== undefined ? itemsById.get(equippedId) : undefined
  const score = useMemo(() => {
    if (!scoring) return undefined
    const base = equipped ? scoreOf(equipped) : undefined
    return (i: Item): ItemScore => ({ value: scoreOf(i), ...(base !== undefined && { delta: scoreOf(i) - base }) })
  }, [scoring, equipped, scoreOf])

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
        <ItemFilters query={query} onChange={setQuery} options={options} weapons={weapons} autoFocus />
      </div>
      <div className="slot-picker-count">
        <span className="result-count">{results.length.toLocaleString()} items</span>
        {hasFilters(query) && (
          <button type="button" className="link-button" onClick={() => setQuery(clearFilters(query))}>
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
          setQuery({ ...query, sort: key, descending: key === sort ? !descending : defaultDescending(key) })
        }}
        showStats={false}
        externalLinks
        score={score}
      />
    </section>
  )
}
