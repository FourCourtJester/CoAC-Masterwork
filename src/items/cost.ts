/**
 * What an item costs to get: crafting materials or a vendor's price, as compact text for the list
 * and fuller text for the item panel.
 */
import { REPUTATION_RANKS, type ItemCost, type ItemDataFile, type ItemSource } from '../data/schema.ts'

type Refs = ItemDataFile['itemRefs']

/** "12g 50s", "3s 20c", "75c". Zero parts are left out. */
export function formatMoney(copper: number): string {
  const g = Math.floor(copper / 10000)
  const s = Math.floor((copper % 10000) / 100)
  const c = copper % 100
  return [g && `${g}g`, s && `${s}s`, c && `${c}c`].filter(Boolean).join(' ') || '0c'
}

function itemName(id: number, refs: Refs): string {
  return refs[id]?.name ?? `Item ${id}`
}

/** "80× Thorium Bar, 12× Arcanite Bar". */
export function reagentsText(reagents: { id: number; count: number }[], refs: Refs): string {
  return reagents.map((r) => `${r.count}× ${itemName(r.id, refs)}`).join(', ')
}

/** "30× Mark of Triumph, 12g 50s, 1500 honor". */
export function costText(cost: ItemCost, refs: Refs): string {
  return [
    ...(cost.items ?? []).map((i) => `${i.count}× ${itemName(i.id, refs)}`),
    cost.money ? formatMoney(cost.money) : '',
    cost.honor ? `${cost.honor} honor` : '',
    cost.arena ? `${cost.arena} arena points` : '',
  ]
    .filter(Boolean)
    .join(', ')
}

/** "Revered with Argent Dawn", or the rank alone when the faction name isn't known. */
export function reputationText(reputation: { faction: number; rank: number }, factions: Record<number, string>): string {
  const rank = REPUTATION_RANKS[reputation.rank] ?? `Rank ${reputation.rank}`
  const faction = factions[reputation.faction]
  return faction ? `${rank} with ${faction}` : rank
}

/**
 * The cost to show on an item's list row, for the source the row headlines: crafting materials for
 * a craft, the price (and reputation) for a vendor. Empty for drops and quests.
 */
export function rowCost(
  headline: ItemSource['type'] | undefined,
  sources: ItemSource[],
  reputation: { faction: number; rank: number } | undefined,
  file: Pick<ItemDataFile, 'itemRefs' | 'factions'>,
): string {
  if (headline === 'crafted') {
    const craft = sources.find((s) => s.type === 'crafted' && s.reagents?.length)
    return craft?.reagents ? reagentsText(craft.reagents, file.itemRefs) : ''
  }
  if (headline === 'vendor') {
    const vendor = sources.find((s) => s.type === 'vendor' && s.cost)
    const price = vendor?.cost ? costText(vendor.cost, file.itemRefs) : ''
    const rep = reputation ? REPUTATION_RANKS[reputation.rank] : ''
    return [price, rep].filter(Boolean).join(' · ')
  }
  return ''
}
