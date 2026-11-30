import { useEffect, useRef, useState } from 'react'
import { inventoryTypeName, subclassName } from '../data/labels.ts'
import type { Item } from '../data/schema.ts'
import { useItemTooltip } from '../items/HoverTooltip.tsx'
import { statLineShort } from '../items/statText.ts'
import { statLines } from '../data/statOrder.ts'

const ROW_HEIGHT = 52
const OVERSCAN = 8

/** The item's stats in display order: core, resistances, green. Long lists are cut off by CSS. */
function statSummary(item: Item): string {
  return statLines(item.stats, item.resistances).map(statLineShort).join(' · ')
}

interface Props {
  items: Item[]
  selectedId?: number
  onSelect: (item: Item) => void
}

/**
 * A windowed list: only the rows in view (plus a few either side) are rendered, so ten thousand
 * items scroll smoothly.
 */
export function ItemList({ items, selectedId, onSelect }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(600)
  const tooltip = useItemTooltip()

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

  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(items.length, Math.ceil((scrollTop + height) / ROW_HEIGHT) + OVERSCAN)

  return (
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
      <div style={{ height: items.length * ROW_HEIGHT, position: 'relative' }}>
        {items.slice(first, last).map((item, i) => {
          const subclass = subclassName(item.class, item.subclass)
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={item.id === selectedId}
              className="item-row"
              style={{ top: (first + i) * ROW_HEIGHT, height: ROW_HEIGHT }}
              onClick={() => onSelect(item)}
              {...tooltip.bind(item)}
            >
              <span className={`item-row-name q${item.quality}`}>{item.name}</span>
              <span className="item-row-ilvl" title="Item level">
                {item.itemLevel}
              </span>
              <span className="item-row-meta">
                {inventoryTypeName(item.inventoryType)}
                {subclass ? ` · ${subclass}` : ''}
                {item.requiredLevel > 1 ? ` · Req ${item.requiredLevel}` : ''}
                {item.tag ? ` · ${item.tag.text}` : ''}
              </span>
              <span className="item-row-stats">{statSummary(item)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
