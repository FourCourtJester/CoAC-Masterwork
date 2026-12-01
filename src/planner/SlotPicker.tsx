import { useEffect, useMemo, useRef, useState } from 'react'
import { ARMOR_TYPES, ITEM_CLASS_ARMOR } from '../data/labels.ts'
import type { Item } from '../data/schema.ts'
import { ItemList } from '../browser/ItemList.tsx'
import { DEFAULT_QUERY, defaultDescending, filterItems, type SortKey } from '../browser/query.ts'
import type { SourceSummary } from '../items/sourceSummary.ts'
import { canUse, type GearSlot } from './build.ts'

interface Props {
  slot: GearSlot
  items: Item[]
  classId?: number
  raceId?: number
  equippedId?: number
  sourceOf: (item: Item) => SourceSummary
  onPick: (item: Item | undefined) => void
  onClose: () => void
}

/**
 * Picks an item for one gear slot: the items that fit the slot and that the class and race may use,
 * searchable and sortable like the item browser. Floats over the page like the browser's item panel.
 */
export function SlotPicker({ slot, items, classId, raceId, equippedId, sourceOf, onPick, onClose }: Props) {
  const [search, setSearch] = useState('')
  const [armorType, setArmorType] = useState('')
  const [sort, setSort] = useState<SortKey>('itemLevel')
  const [descending, setDescending] = useState(true)
  const panel = useRef<HTMLElement>(null)

  const fitting = useMemo(() => {
    const types = new Set(slot.inventoryTypes)
    return items.filter((i) => types.has(i.inventoryType) && canUse(i, classId, raceId))
  }, [items, slot, classId, raceId])
  const hasArmorTypes = fitting.some((i) => i.class === ITEM_CLASS_ARMOR && i.subclass >= 1 && i.subclass <= 4)
  const results = useMemo(
    () =>
      filterItems(fitting, { ...DEFAULT_QUERY, search, armorType, sort, descending }, { sourceLabel: (i) => sourceOf(i).label }),
    [fitting, search, armorType, sort, descending, sourceOf],
  )

  // Esc or a click outside closes the picker, as with the item panel.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (target && !panel.current?.contains(target) && !target.closest('.gear-slot')) closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [])

  return (
    <aside ref={panel} className="slot-picker" aria-label={`Choose ${slot.label}`}>
      <header className="slot-picker-head">
        <h2>{slot.label}</h2>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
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
            {ARMOR_TYPES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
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
      />
    </aside>
  )
}
