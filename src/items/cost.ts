/**
 * What an item costs to get: crafting materials or a vendor's price. Costs are lists of parts
 * (an item and how many, or plain text such as money) so the page can draw item icons; the text
 * versions join the same parts.
 */
import { REPUTATION_RANKS, type ItemCost, type ItemDataFile, type ItemSource } from '../../coac-spellbook/schema/schema.ts'

type Refs = ItemDataFile['itemRefs']

export type CostPart =
  | { kind: 'item'; id: number; count: number; name: string; quality?: number; icon?: string }
  | { kind: 'money'; copper: number }
  | { kind: 'text'; text: string }

/** "12g 50s", "3s 20c", "75c". Zero parts are left out. */
export function formatMoney(copper: number): string {
  const g = Math.floor(copper / 10000)
  const s = Math.floor((copper % 10000) / 100)
  const c = copper % 100
  return [g && `${g}g`, s && `${s}s`, c && `${c}c`].filter(Boolean).join(' ') || '0c'
}

function itemPart(id: number, count: number, refs: Refs): CostPart {
  const ref = refs[id]
  return {
    kind: 'item',
    id,
    count,
    name: ref?.name ?? `Item ${id}`,
    ...(ref && { quality: ref.quality }),
    ...(ref?.icon && { icon: ref.icon }),
  }
}

export function reagentParts(reagents: { id: number; count: number }[], refs: Refs): CostPart[] {
  return reagents.map((r) => itemPart(r.id, r.count, refs))
}

export function costParts(cost: ItemCost, refs: Refs): CostPart[] {
  const parts: CostPart[] = (cost.items ?? []).map((i) => itemPart(i.id, i.count, refs))
  if (cost.money) parts.push({ kind: 'money', copper: cost.money })
  if (cost.honor) parts.push({ kind: 'text', text: `${cost.honor} honor` })
  if (cost.arena) parts.push({ kind: 'text', text: `${cost.arena} arena points` })
  return parts
}

export function partText(part: CostPart): string {
  if (part.kind === 'item') return `${part.count}× ${part.name}`
  if (part.kind === 'money') return formatMoney(part.copper)
  return part.text
}

/** "80× Thorium Bar, 12× Arcanite Bar". */
export function reagentsText(reagents: { id: number; count: number }[], refs: Refs): string {
  return reagentParts(reagents, refs).map(partText).join(', ')
}

/** "30× Mark of Triumph, 12g 50s, 1500 honor". */
export function costText(cost: ItemCost, refs: Refs): string {
  return costParts(cost, refs).map(partText).join(', ')
}

/** "Revered with Argent Dawn", or the rank alone when the faction name isn't known. */
export function reputationText(reputation: { faction: number; rank: number }, factions: Record<number, string>): string {
  const rank = REPUTATION_RANKS[reputation.rank] ?? `Rank ${reputation.rank}`
  const faction = factions[reputation.faction]
  return faction ? `${rank} with ${faction}` : rank
}

/**
 * The cost to show on an item's list row, for the source the row headlines: crafting materials for
 * a craft, the price (and reputation rank) for a vendor, and what a quest asks for when it has a cost
 * (an enchant's libram or tokens). Empty for drops and other quests.
 */
export function rowCostParts(
  headline: ItemSource['type'] | undefined,
  sources: ItemSource[],
  reputation: { faction: number; rank: number } | undefined,
  file: Pick<ItemDataFile, 'itemRefs' | 'factions'>,
): CostPart[] {
  if (headline === 'crafted') {
    const craft = sources.find((s) => s.type === 'crafted' && s.reagents?.length)
    return craft?.reagents ? reagentParts(craft.reagents, file.itemRefs) : []
  }
  if (headline === 'vendor') {
    const vendor = sources.find((s) => s.type === 'vendor' && s.cost)
    const parts = vendor?.cost ? costParts(vendor.cost, file.itemRefs) : []
    const rank = reputation ? REPUTATION_RANKS[reputation.rank] : undefined
    if (rank) parts.push({ kind: 'text', text: rank })
    return parts
  }
  if (headline === 'quest') {
    const quest = sources.find((s) => s.type === 'quest' && (s.cost || s.reputation))
    const parts = quest?.cost ? costParts(quest.cost, file.itemRefs) : []
    const rank = quest?.reputation ? REPUTATION_RANKS[quest.reputation.rank] : undefined
    if (rank) parts.push({ kind: 'text', text: rank })
    return parts
  }
  return []
}
