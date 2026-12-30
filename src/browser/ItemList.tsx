import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { formatChance, inventoryTypeName, itemTypeGroup, subclassName } from '../data/labels.ts'
import type { Item } from '../../coac-spellbook/schema/schema.ts'
import { useItemTooltip } from '../items/HoverTooltip.tsx'
import { rowCostParts } from '../items/cost.ts'
import { CostParts } from '../items/CostParts.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { UpcomingTag } from '../items/Upcoming.tsx'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { SourceSummary } from '../items/sourceSummary.ts'
import { itemStatsShort } from '../items/statText.ts'
import { difficultyLabel } from '../items/versions.ts'
import type { SortKey } from './query.ts'
import { COAC_DOMAIN, coaItemUrl } from '../data/links.ts'
import { Icon } from '../ui/icons.tsx'

/** Row heights: two lines on wide screens, five on phones. */
const ROW_HEIGHT = 52
const ROW_HEIGHT_NARROW = 112
const NARROW = '(max-width: 640px)'
const OVERSCAN = 8


function useNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(NARROW)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(NARROW).matches,
  )
}

const COLUMNS: { key?: SortKey; label: string; className: string }[] = [
  { key: 'name', label: 'Name', className: 'col-name' },
  // Second when there's a score: it's what the list is sorted by.
  { key: 'score', label: 'Score', className: 'col-score' },
  { key: 'source', label: 'Source', className: 'col-source' },
  { label: 'Cost', className: 'col-cost' },
  { key: 'itemLevel', label: 'Item level', className: 'col-ilvl' },
]

/** An item, one of its difficulties (`of` is the item it's listed under), one of its rolls, or a heading. */
type Row = { item: Item; of?: Item; variant?: ItemVariant } | { group: string; count: number }

/** One version of an item the list can expand to: a random roll ("of the Tiger"). */
export interface ItemVariant {
  key: string
  label: string
  /** Its stats, short. */
  detail: string
  /** Chance to roll it, in percent; shown in the Source column. */
  chance?: number
  score?: ItemScore
  /** The item as this version (name and stats), for its tooltip. */
  item?: Item
}

/** An item's score from the planner's stat weights, and how it compares with the equipped item. */
export interface ItemScore {
  value: number
  /** Score minus the equipped item's; absent when the slot is empty. */
  delta?: number
}

const fmtScore = (n: number) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })

interface Props {
  items: Item[]
  /**
   * The difficulties of an item that has several, highest first, by the ID of the one in `items`.
   * Its row opens them, and each is picked, or opens its own rolls, like an item.
   */
  versions?: Map<number, Item[]>
  selectedId?: number
  onSelect: (item: Item, variant?: string) => void
  sourceOf: (item: Item) => SourceSummary
  sort: SortKey
  descending: boolean
  /** Items come grouped by type: each group starts under a heading with its count. */
  grouped?: boolean
  /** Called when a column header is clicked. */
  onSort: (key: SortKey) => void
  /** False to leave out the stats line under the item level (the planner's slot picker). */
  showStats?: boolean
  /** Adds a link to each item's page on CoAC's site at the end of its row. */
  externalLinks?: boolean
  /** Adds a Score column (the planner's slot picker, when the character has stat weights). */
  score?: (item: Item) => ItemScore
  /**
   * Versions an item expands to (its random rolls). An item with versions isn't picked itself:
   * its row opens them, and picking one calls onSelect with its key.
   */
  variants?: (item: Item) => ItemVariant[]
  /** Items whose versions show without a click (found by a version's name); a click hides them. */
  openVariants?: (item: Item) => boolean
  /** Whether opening an item's difficulties also opens the rolls of the highest. */
  openFirst?: (item: Item) => boolean
  /** The selected item's version, to mark it. */
  selectedVariant?: string
}

/**
 * A windowed list: only the rows in view (plus a few either side) are rendered, so ten thousand
 * items scroll smoothly. Column headers sort; clicking the active one reverses it.
 */
export function ItemList({
  items,
  versions,
  selectedId,
  onSelect,
  sourceOf,
  sort,
  descending,
  grouped = false,
  onSort,
  showStats = true,
  externalLinks = false,
  score,
  variants,
  openVariants,
  openFirst,
  selectedVariant,
}: Props) {
  // The items opened or closed by a click, against how they start (closed, or open by openVariants).
  const [toggled, setToggled] = useState<Set<number>>(new Set())
  // The difficulty whose rolls show, by item: one at a time, so opening another closes it.
  const [openVersion, setOpenVersion] = useState<Map<number, number | undefined>>(new Map())
  // A new search starts each item as it opens.
  useEffect(() => {
    setToggled(new Set())
    setOpenVersion(new Map())
  }, [openVariants, openFirst])
  const isOpen = useCallback(
    (item: Item) => (openVariants?.(item) ?? false) !== toggled.has(item.id),
    [openVariants, toggled],
  )
  const isVersionOpen = useCallback(
    (item: Item, version: Item) =>
      openVersion.has(item.id) ? openVersion.get(item.id) === version.id : !!openFirst?.(item) && versions?.get(item.id)?.[0] === version,
    [openVersion, openFirst, versions],
  )
  const scroller = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(600)
  const tooltip = useItemTooltip()
  const rowHeight = useNarrow() ? ROW_HEIGHT_NARROW : ROW_HEIGHT
  const { file } = useItemData()

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const observer = new ResizeObserver(() => setHeight(el.clientHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // A new result set starts from the top.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    setScrollTop(0)
    tooltip.hide()
  }, [items, tooltip])

  // The rows: each item, then its difficulties or rolls when it's expanded.
  // Grouped by type, each type starts under a heading with its count.
  const rows = useMemo(() => {
    const out: Row[] = []
    const groups = grouped ? items.map((item) => itemTypeGroup(item).label) : []
    items.forEach((item, i) => {
      if (groups.length && groups[i] !== groups[i - 1]) {
        let count = 1
        while (groups[i + count] === groups[i]) count++
        out.push({ group: groups[i]!, count })
      }
      out.push({ item })
      if (!isOpen(item)) return
      const rolls = (of: Item, under?: Item) =>
        variants?.(of).map((variant): Row => ({ item: of, variant, ...(under && { of: under }) })) ?? []
      const own = versions?.get(item.id)
      if (!own) out.push(...rolls(item))
      else {
        for (const version of own) {
          out.push({ item: version, of: item })
          if (isVersionOpen(item, version)) out.push(...rolls(version, item))
        }
      }
    })
    return out
  }, [items, versions, variants, isOpen, isVersionOpen, grouped])
  const toggle = (id: number) =>
    setToggled((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  // Opening a difficulty can close one above it: the opened row stays where it was on the screen.
  const anchor = useRef<{ version: Item; index: number }>(undefined)
  const versionIndex = (version: Item) => rows.findIndex((r) => 'item' in r && r.of && !r.variant && r.item === version)
  useLayoutEffect(() => {
    const held = anchor.current
    const el = scroller.current
    anchor.current = undefined
    if (!held || !el) return
    const moved = versionIndex(held.version) - held.index
    if (!moved) return
    // On phones the slot picker's list doesn't scroll itself: what holds it does.
    let box: HTMLElement | null = el
    while (box && (box.scrollHeight <= box.clientHeight || !/auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    ;(box ?? document.scrollingElement)?.scrollBy({ top: moved * rowHeight, behavior: 'instant' })
  })
  const toggleVersion = (item: Item, version: Item) => {
    anchor.current = { version, index: versionIndex(version) }
    const next = isVersionOpen(item, version) ? undefined : version.id
    setOpenVersion((prev) => new Map(prev).set(item.id, next))
  }

  const sortButton = (key: SortKey, label: string, className = '') => {
    const active = sort === key
    return (
      <button
        key={key}
        type="button"
        className={`sort-button ${className}${active ? ' active' : ''}`}
        aria-pressed={active}
        data-tip={active ? 'Click to reverse' : `Sort by ${label.toLowerCase()}`}
        onClick={() => onSort(key)}
      >
        {label}
        <span className="sort-arrow" aria-hidden="true">
          {active ? (descending ? '▼' : '▲') : ''}
        </span>
        {active && <span className="visually-hidden">{descending ? ', descending' : ', ascending'}</span>}
      </button>
    )
  }

  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN)
  const last = Math.min(rows.length, Math.ceil((scrollTop + height) / rowHeight) + OVERSCAN)

  return (
    <div
      className={`item-list-wrap${showStats ? '' : ' item-list-no-stats'}${externalLinks ? ' item-list-links' : ''}${score ? ' item-list-scored' : ''}`}
    >
      <div className="item-list-header" role="toolbar" aria-label="Sort items">
        <span className="col-icon" aria-hidden="true" />
        {COLUMNS.filter((c) => score || c.key !== 'score').map((c) => {
          if (!c.key) {
            return (
              <span key={c.label} className={`sort-button ${c.className}`}>
                {c.label}
              </span>
            )
          }
          return sortButton(c.key, c.label, c.className)
        })}
      </div>
      <div
        ref={scroller}
        className="item-list"
        role="listbox"
        aria-label="Items"
        onScroll={(e) => {
          setScrollTop(e.currentTarget.scrollTop)
          // Rows move under a still cursor while scrolling; hide rather than show the wrong item.
          tooltip.hide()
        }}
      >
        <div style={{ height: rows.length * rowHeight, position: 'relative' }}>
          {rows.slice(first, last).map((r, i) => {
            const top = (first + i) * rowHeight
            if ('group' in r) {
              return (
                <div key={`group:${r.group}`} className="item-group-row" role="presentation" style={{ top, height: rowHeight }}>
                  {r.group} <span className="item-group-count">{r.count}</span>
                </div>
              )
            }
            const { item, of, variant } = r
            if (variant) {
              return (
                <button
                  key={`${item.id}:${variant.key}`}
                  type="button"
                  role="option"
                  aria-selected={item.id === selectedId && variant.key === selectedVariant}
                  className={`item-row item-row-variant${of ? ' item-row-nested' : ''}`}
                  style={{ top, height: rowHeight }}
                  onClick={() => {
                    tooltip.hide()
                    onSelect(item, variant.key)
                  }}
                  {...tooltip.bind(variant.item ?? item)}
                >
                  <span className="item-row-icon">
                    <ItemIcon icon={item.icon} quality={item.quality} />
                  </span>
                  <span className={`item-row-name q${item.quality}`}>{variant.label}</span>
                  {variant.chance !== undefined && (
                    <span className="item-row-source item-row-chance" data-tip="Chance to roll">
                      {formatChance(variant.chance)}
                    </span>
                  )}
                  {variant.score && <ScoreCell score={variant.score} />}
                  <span className="item-row-meta">{variant.detail}</span>
                </button>
              )
            }
            // An item opens its difficulties, or its rolls; a difficulty opens its rolls. What opens
            // isn't picked as a whole.
            const own = of ? undefined : versions?.get(item.id)
            const rolls = own ? 0 : (variants?.(item).length ?? 0)
            const opens = own ? `${own.length} difficulties` : rolls > 0 ? `${rolls} ${rolls === 1 ? 'roll' : 'rolls'}` : ''
            const expanded = of ? isVersionOpen(of, item) : isOpen(item)
            const flip = () => (of ? toggleVersion(of, item) : toggle(item.id))
            const difficulty = of && difficultyLabel(item)
            const subclass = subclassName(item.class, item.subclass)
            const source = sourceOf(item)
            // The difficulties are in the count, so an entry with several leaves its own out.
            const kind = [inventoryTypeName(item.inventoryType), subclass, own ? '' : item.tag?.text]
            // Under its item, a difficulty says what's its own: its stats, where the list has no column for them.
            const about = of ? [showStats || rolls > 0 ? '' : itemStatsShort(item)] : kind
            const row = (
              <button
                key={`${item.id}${of ? ':version' : ''}`}
                type="button"
                role="option"
                aria-selected={own ? own.some((v) => v.id === selectedId) : item.id === selectedId}
                {...(opens && { 'aria-expanded': expanded })}
                className={`item-row${opens ? ' item-row-parent' : ''}${of ? ' item-row-variant item-row-version' : ''}`}
                style={{ top, height: rowHeight }}
                onClick={() => {
                  // The row may move or go away (the planner's picker closes): don't leave its tooltip behind.
                  tooltip.hide()
                  if (opens) flip()
                  else onSelect(item)
                }}
                {...tooltip.bind(item)}
              >
                <span className="item-row-icon">
                  <ItemIcon icon={item.icon} quality={item.quality} />
                </span>
                <span className={`item-row-name q${item.quality}`}>{difficulty ?? item.name}</span>
                <span className="item-row-source">{source.label}</span>
                {score && <ScoreCell score={score(item)} />}
                <span className="item-row-ilvl">
                  {item.itemLevel}
                </span>
                <span className="item-row-meta">
                  <UpcomingTag of={item} />
                  {about.filter(Boolean).join(' · ')}
                  {opens && (
                    <span className="item-row-versions">
                      {about.some(Boolean) && ' · '}
                      {opens}
                    </span>
                  )}
                </span>
                <span className="item-row-place">{source.detail}</span>
                <span className="item-row-cost">
                  <CostParts parts={rowCostParts(source.type, item.sources, item.reputation, file)} compact />
                </span>
                {showStats && <span className="item-row-stats">{itemStatsShort(item)}</span>}
              </button>
            )
            // Controls can't sit inside the row's button: they are siblings laid over the row.
            const what = own ? `the ${own.length} difficulties` : `the ${rolls} random ${rolls === 1 ? 'roll' : 'rolls'}`
            const expand = opens && (
              <button
                type="button"
                className={`item-row-expand${of ? ' item-row-expand-nested' : ''}`}
                style={{ top: top + rowHeight / 2 }}
                aria-expanded={expanded}
                aria-label={`${expanded ? 'Hide' : 'Show'} ${what} of ${difficulty ? `${difficulty} ` : ''}${item.name}`}
                data-tip={own ? opens : `${rolls} random ${rolls === 1 ? 'roll' : 'rolls'}`}
                onClick={flip}
              >
                <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
              </button>
            )
            if (!externalLinks && !expand) return row
            return (
              <Fragment key={`${item.id}${of ? ':version' : ''}`}>
                {row}
                {expand}
                {externalLinks && <a
                  className="item-row-link"
                  style={{ top: top + rowHeight / 2 }}
                  href={coaItemUrl(item.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-tip={`View on ${COAC_DOMAIN}`}
                  aria-label={`${item.name} on ${COAC_DOMAIN}`}
                >
                  <Icon name="external" />
                </a>}
              </Fragment>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function ScoreCell({ score }: { score: ItemScore }) {
  const { value, delta } = score
  const change = delta === undefined || Math.abs(delta) < 0.05 ? undefined : delta
  return (
    <span className="item-row-score" data-tip="Score from your stat weights">
      <span className="score-value">{fmtScore(value)}</span>
      {change !== undefined && (
        <span className={`score-delta ${change > 0 ? 'up' : 'down'}`} data-tip="Compared with what's equipped">
          {change > 0 ? '+' : '−'}
          {fmtScore(Math.abs(change))}
        </span>
      )}
    </span>
  )
}
