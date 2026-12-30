import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import { ItemDetail } from '../items/ItemDetail.tsx'
import { ItemFilters, filterOptions } from './ItemFilters.tsx'
import { ItemList } from './ItemList.tsx'
import { type SourceCategory, sourceCategory } from '../items/sourceCategory.ts'
import { sourceSummary, type SourceSummary } from '../items/sourceSummary.ts'
import { collapseVersions } from '../items/versions.ts'
import { SLOTS, WEAPON_TYPES } from '../data/labels.ts'
import type { Item } from '../../coac-spellbook/schema/schema.ts'
import { itemRolls, withRoll } from '../planner/rolls.ts'
import {
  clearFilters,
  defaultDescending,
  filterItems,
  hasFilters,
  parseQuery,
  serializeQuery,
  type ItemQuery,
  type SortKey,
} from './query.ts'

// On narrow screens the filters start collapsed so the results are visible.
const startCollapsed = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches

/** Search, filter and sort the item catalogue. All state lives in the URL, so views can be shared. */
export function ItemBrowser() {
  const { items, itemsById, file, mapsById, preview } = useItemData()
  const [params, setParams] = useSearchParams()
  // The query is rebuilt only when the filters change, not when an item is opened or closed (which
  // also changes the URL): new results scroll the list back to the top.
  const queryKey = serializeQuery(parseQuery(params)).toString()
  const query = useMemo(() => parseQuery(new URLSearchParams(queryKey)), [queryKey])
  const selectedId = params.has('item') ? Number(params.get('item')) : undefined
  const selected = selectedId !== undefined ? itemsById.get(selectedId) : undefined

  // Source summaries are computed once per item and shared by the list and the source sort.
  const sourceOf = useMemo(() => {
    const cache = new Map<Item, SourceSummary>()
    return (item: Item) => {
      let s = cache.get(item)
      if (!s) cache.set(item, (s = sourceSummary(item, mapsById)))
      return s
    }
  }, [mapsById])
  const categoryOf = useMemo(() => {
    const cache = new Map<Item, SourceCategory>()
    return (i: Item) => {
      let c = cache.get(i)
      if (!c) cache.set(i, (c = sourceCategory(i, mapsById).category))
      return c
    }
  }, [mapsById])
  // Items with random rolls as each roll makes them, so a stat filter finds a stat only a roll gives.
  const rolledForms = useMemo(() => {
    const cache = new Map<Item, Item[]>()
    return (i: Item) => {
      let forms = cache.get(i)
      if (!forms) cache.set(i, (forms = itemRolls(i, file).map((roll) => withRoll(i, roll))))
      return forms
    }
  }, [file])
  // What live items gain with the previewed phase counts for the location filter while it's on.
  const added = preview?.shown ? preview.sources : undefined
  const { items: results, versions } = useMemo(
    () =>
      collapseVersions(filterItems(items, query, {
        sourceLabel: (i) => sourceOf(i).label,
        mapType: (m) => mapsById.get(m)?.type,
        category: categoryOf,
        variants: rolledForms,
        addedSources: (i) => added?.get(i.id),
      })),
    [items, query, sourceOf, mapsById, categoryOf, rolledForms, added],
  )
  const total = useMemo(() => collapseVersions(items).items.length, [items])
  // Offer only the choices the chosen slot's (or Armor's, or Weapons') items have, as the slot picker does.
  const options = useMemo(() => {
    const slots = SLOTS.filter((s) => (query.slot ? s.key === query.slot : s.group === query.kind))
    const types = query.slot || query.kind ? new Set(slots.flatMap((s) => s.inventoryTypes)) : undefined
    const inSlot = types ? items.filter((i) => types.has(i.inventoryType)) : items
    const weaponTypes = new Set(
      WEAPON_TYPES.filter((t) => inSlot.some((i) => t.matches.some(([c, sc]) => i.class === c && i.subclass === sc))).map(
        (t) => t.key,
      ),
    )
    // Places something comes from (Deeprun Tram has nothing), and the chosen one so the list can show it.
    const placed = new Set(inSlot.flatMap((i) => [...i.sources, ...(added?.get(i.id) ?? [])].flatMap((s) => s.maps)))
    const maps = file.maps.filter((m) => placed.has(m.id) || m.id === query.map)
    return { ...filterOptions(inSlot, categoryOf, rolledForms), weaponTypes, maps }
  }, [items, query.slot, query.kind, query.map, categoryOf, file.maps, rolledForms, added])

  /** `item` defaults to the open item; null closes it. */
  const update = (next: ItemQuery, item: number | null | undefined = selectedId) => {
    const p = serializeQuery(next)
    if (item != null) p.set('item', String(item))
    setParams(p, { replace: true })
  }

  // The item panel floats over the list as a drawer: Esc or a click outside it closes it, except
  // a click on another row, which shows that item instead.
  const drawer = useRef<HTMLElement>(null)
  const close = () => update(query, null)
  const closeRef = useRef(close)
  closeRef.current = close
  const open = selected !== undefined
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!target || drawer.current?.contains(target) || target.closest('.item-row, .item-row-expand')) return
      closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div className="browser">
      <aside className="browser-filters">
        <details open={!startCollapsed} className="filters-toggle">
          <summary>Filters</summary>
          <form className="filters" onSubmit={(e) => e.preventDefault()} role="search">
            <ItemFilters query={query} onChange={(q) => update(q)} options={options} weapons={query.kind === 'weapon'} browser />
            {hasFilters(query) && (
              <button type="button" className="link-button" onClick={() => update(clearFilters(query))}>
                Clear filters
              </button>
            )}
          </form>
        </details>
      </aside>
      <section className="browser-results" aria-label="Results">
        <p className="result-count" aria-live="polite">
          {results.length.toLocaleString()} of {total.toLocaleString()} items
        </p>
        <ItemList
          items={results}
          versions={versions}
          selectedId={selectedId}
          onSelect={(item) => update(query, item.id)}
          sourceOf={sourceOf}
          // The Item level column sorts by tier (quality, then item level).
          sort={query.sort === 'tier' ? 'itemLevel' : query.sort}
          descending={query.descending}
          grouped={query.group === 'type'}
          onSort={(clicked: SortKey) => {
            const key = clicked === 'itemLevel' ? 'tier' : clicked
            update({ ...query, sort: key, descending: key === query.sort ? !query.descending : defaultDescending(key) })
          }}
        />
      </section>
      {selected && (
        <aside ref={drawer} className="browser-detail" aria-label="Selected item">
          <button type="button" className="close" aria-label="Close item" onClick={close}>
            ×
          </button>
          <ItemDetail item={selected} />
        </aside>
      )}
    </div>
  )
}
