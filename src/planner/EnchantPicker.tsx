import { useEffect, useMemo, useRef, useState } from 'react'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { Enchant, Item } from '../../coac-spellbook/schema/schema.ts'
import type { ItemScore } from '../browser/ItemList.tsx'
import { EnchantList } from '../items/EnchantList.tsx'
import { UpcomingMenu } from '../items/Upcoming.tsx'
import { Icon } from '../ui/icons.tsx'
import type { GearSlot } from './build.ts'
import { byEnchantRank, enchantFits, enchantItem } from './enchants.ts'
import { hasWeights, itemScore, type Weights } from './statLines.ts'

/** The enchants that can go on `item`, best first by `weights`, else highest recipe skill first. */
export function enchantsFor(item: Item, enchants: Iterable<Enchant>, weights?: Weights): Enchant[] {
  const scored = hasWeights(weights)
  return [...enchants]
    .filter((e) => enchantFits(e, item))
    .map((e) => ({ e, score: scored ? itemScore(enchantItem(e), weights!) : 0 }))
    .sort((a, b) => b.score - a.score || byEnchantRank(a.e, b.e))
    .map(({ e }) => e)
}

/**
 * Picks the enchant for one gear slot: those that the slot's item can take, searchable and scored
 * by the character's stat weights. Shown in the middle of the character sheet, like the item picker.
 */
export function EnchantPicker({
  slot,
  item,
  enchantId,
  weights,
  onPick,
  onClose,
}: {
  slot: GearSlot
  item: Item
  enchantId?: number
  weights?: Weights
  onPick: (enchant: Enchant | undefined) => void
  onClose: () => void
}) {
  const { enchants, enchantsById } = useItemData()
  const [search, setSearch] = useState('')
  const fitting = useMemo(() => enchantsFor(item, enchants, weights), [item, enchants, weights])
  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return fitting.filter((e) => words.every((w) => `${e.name} ${e.text}`.toLowerCase().includes(w)))
  }, [fitting, search])

  const scoring = hasWeights(weights)
  const current = enchantId !== undefined ? enchantsById.get(enchantId) : undefined
  const currentScore = scoring && current && enchantFits(current, item) ? itemScore(enchantItem(current), weights!) : undefined
  const score = scoring
    ? (e: Enchant): ItemScore => {
        const value = itemScore(enchantItem(e), weights!)
        return { value, ...(currentScore !== undefined && { delta: value - currentScore }) }
      }
    : undefined

  // Esc goes back to the stats.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <section className="slot-picker enchant-picker" aria-label={`Enchant ${slot.label}`}>
      <header className="slot-picker-head">
        <h2>Enchant {slot.label}</h2>
        {enchantId !== undefined && (
          <button type="button" className="button-warning" onClick={() => onPick(undefined)}>
            <Icon name="trash" /> Remove enchant
          </button>
        )}
        <button type="button" className="button-close" aria-label="Close and show the stats" data-tip="Close (Esc)" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </header>
      <div className="slot-picker-filters filter-with-cog">
        <input
          type="search"
          className="enchant-search"
          placeholder="Search enchants"
          aria-label="Search enchants"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <UpcomingMenu />
      </div>
      <div className="slot-picker-count">
        <span className="result-count">
          {shown.length.toLocaleString()} enchants for {item.name}
        </span>
      </div>
      <EnchantList enchants={shown} selectedId={enchantId} onSelect={(e) => onPick(e)} {...(score && { score })} />
    </section>
  )
}
