import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { StatKey } from '../data/schema.ts'
import { ItemDetail } from '../items/ItemDetail.tsx'
import { FilterPanel } from './FilterPanel.tsx'
import { ItemList } from './ItemList.tsx'
import { sourceSummary, type SourceSummary } from '../items/sourceSummary.ts'
import { WEAPON_TYPES } from '../data/labels.ts'
import type { Item } from '../data/schema.ts'
import { defaultDescending, filterItems, parseQuery, serializeQuery, type ItemQuery, type SortKey } from './query.ts'

// On narrow screens the filters start collapsed so the results are visible.
const startCollapsed = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches

/** Search, filter and sort the item catalogue. All state lives in the URL, so views can be shared. */
export function ItemBrowser() {
  const { items, itemsById, file, mapsById } = useItemData()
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
  const results = useMemo(
    () =>
      filterItems(items, query, {
        sourceLabel: (i) => sourceOf(i).label,
        mapType: (m) => mapsById.get(m)?.type,
      }),
    [items, query, sourceOf, mapsById],
  )
  const weaponTypes = useMemo(
    () =>
      new Set(
        WEAPON_TYPES.filter((t) => items.some((i) => t.matches.some(([c, sc]) => i.class === c && i.subclass === sc))).map(
          (t) => t.key,
        ),
      ),
    [items],
  )
  const availableStats = useMemo(() => {
    const counts = new Map<StatKey, number>()
    for (const item of items) for (const k of Object.keys(item.stats) as StatKey[]) counts.set(k, (counts.get(k) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }, [items])

  const tags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) if (item.tag) counts.set(item.tag.text, (counts.get(item.tag.text) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1]).map(([t]) => t)
  }, [items])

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
      if (!target || drawer.current?.contains(target) || target.closest('.item-row')) return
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
          <FilterPanel query={query} maps={file.maps} availableStats={availableStats} tags={tags} weaponTypes={weaponTypes} onChange={(q) => update(q)} />
        </details>
      </aside>
      <section className="browser-results" aria-label="Results">
        <p className="result-count" aria-live="polite">
          {results.length.toLocaleString()} of {items.length.toLocaleString()} items
        </p>
        <ItemList
          items={results}
          selectedId={selectedId}
          onSelect={(item) => update(query, item.id)}
          sourceOf={sourceOf}
          sort={query.sort}
          descending={query.descending}
          onSort={(key: SortKey) =>
            update({
              ...query,
              sort: key,
              descending: key === query.sort ? !query.descending : defaultDescending(key),
            })
          }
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
