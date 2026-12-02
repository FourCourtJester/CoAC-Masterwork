import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { inventoryTypeName, subclassName } from '../data/labels.ts'
import type { Item } from '../data/schema.ts'
import { useItemTooltip } from '../items/HoverTooltip.tsx'
import { rowCostParts } from '../items/cost.ts'
import { CostParts } from '../items/CostParts.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { SourceSummary } from '../items/sourceSummary.ts'
import { itemStatsShort } from '../items/statText.ts'
import type { SortKey } from './query.ts'
import { coaItemUrl } from '../data/links.ts'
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

/** An item's score from the planner's stat weights, and how it compares with the equipped item. */
export interface ItemScore {
  value: number
  /** Score minus the equipped item's; absent when the slot is empty. */
  delta?: number
}

const fmtScore = (n: number) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })

interface Props {
  items: Item[]
  selectedId?: number
  onSelect: (item: Item) => void
  sourceOf: (item: Item) => SourceSummary
  sort: SortKey
  descending: boolean
  /** Called when a column header is clicked. */
  onSort: (key: SortKey) => void
  /** False to leave out the stats line under the item level (the planner's slot picker). */
  showStats?: boolean
  /** Adds a link to each item's page on coa-core.cc at the end of its row. */
  externalLinks?: boolean
  /** Adds a Score column (the planner's slot picker, when the character has stat weights). */
  score?: (item: Item) => ItemScore
}

/**
 * A windowed list: only the rows in view (plus a few either side) are rendered, so ten thousand
 * items scroll smoothly. Column headers sort; clicking the active one reverses it.
 */
export function ItemList({
  items,
  selectedId,
  onSelect,
  sourceOf,
  sort,
  descending,
  onSort,
  showStats = true,
  externalLinks = false,
  score,
}: Props) {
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

  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN)
  const last = Math.min(items.length, Math.ceil((scrollTop + height) / rowHeight) + OVERSCAN)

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
          const key = c.key
          const active = sort === key
          return (
            <button
              key={c.key}
              type="button"
              className={`sort-button ${c.className}${active ? ' active' : ''}`}
              aria-pressed={active}
              title={active ? 'Click to reverse' : `Sort by ${c.label.toLowerCase()}`}
              onClick={() => onSort(key)}
            >
              {c.label}
              <span className="sort-arrow" aria-hidden="true">
                {active ? (descending ? '▼' : '▲') : ''}
              </span>
              {active && <span className="visually-hidden">{descending ? ', descending' : ', ascending'}</span>}
            </button>
          )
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
        <div style={{ height: items.length * rowHeight, position: 'relative' }}>
          {items.slice(first, last).map((item, i) => {
            const subclass = subclassName(item.class, item.subclass)
            const source = sourceOf(item)
            const top = (first + i) * rowHeight
            const row = (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={item.id === selectedId}
                className="item-row"
                style={{ top, height: rowHeight }}
                onClick={() => {
                  // The row may move or go away (the planner's picker closes): don't leave its tooltip behind.
                  tooltip.hide()
                  onSelect(item)
                }}
                {...tooltip.bind(item)}
              >
                <span className="item-row-icon">
                  <ItemIcon icon={item.icon} quality={item.quality} />
                </span>
                <span className={`item-row-name q${item.quality}`}>{item.name}</span>
                <span className="item-row-source">{source.label}</span>
                {score && <ScoreCell score={score(item)} />}
                <span className="item-row-ilvl" title="Item level">
                  {item.itemLevel}
                </span>
                <span className="item-row-meta">
                  {inventoryTypeName(item.inventoryType)}
                  {subclass ? ` · ${subclass}` : ''}
                  {item.tag ? ` · ${item.tag.text}` : ''}
                </span>
                <span className="item-row-place">{source.detail}</span>
                <span className="item-row-cost">
                  <CostParts parts={rowCostParts(source.type, item.sources, item.reputation, file)} compact />
                </span>
                {showStats && <span className="item-row-stats">{itemStatsShort(item)}</span>}
              </button>
            )
            if (!externalLinks) return row
            // A link can't sit inside the row's button: it is a sibling laid over the row's end.
            return (
              <Fragment key={item.id}>
                {row}
                <a
                  className="item-row-link"
                  style={{ top: top + rowHeight / 2 }}
                  href={coaItemUrl(item.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View on coa-core.cc"
                  aria-label={`${item.name} on coa-core.cc`}
                >
                  <Icon name="external" />
                </a>
              </Fragment>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function ScoreCell({ score }: { score: ItemScore }) {
  const { value, delta } = score
  const change = delta === undefined || Math.abs(delta) < 0.05 ? undefined : delta
  return (
    <span className="item-row-score" title="Score from your stat weights">
      <span className="score-value">{fmtScore(value)}</span>
      {change !== undefined && (
        <span className={`score-delta ${change > 0 ? 'up' : 'down'}`} title="Compared with what's equipped">
          {change > 0 ? '+' : '−'}
          {fmtScore(Math.abs(change))}
        </span>
      )}
    </span>
  )
}
