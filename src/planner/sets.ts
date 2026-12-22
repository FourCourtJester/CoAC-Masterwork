/**
 * Set bonuses in the planner. The server counts every worn item of a set, two of one ring included,
 * and a bonus is on once that count reaches its pieces. A bonus's item stats count like gear; the
 * rest of it (procs, percentages, conditions) is only its text.
 */
import type { Item, ItemSetData, SetBonus } from '../../coac-spellbook/schema/schema.ts'
import { itemScore, type Weights } from './statLines.ts'

/** How many items of each set are worn, by set ID. */
export function setCounts(items: Iterable<Item>): Map<number, number> {
  const out = new Map<number, number>()
  for (const item of items) if (item.itemSet) out.set(item.itemSet, (out.get(item.itemSet) ?? 0) + 1)
  return out
}

/** Whether a bonus has any item stats to count. */
export function bonusCounts(bonus: SetBonus): boolean {
  return !!(bonus.armor || Object.keys(bonus.stats ?? {}).length || Object.keys(bonus.resistances ?? {}).length)
}

/**
 * The bonus as an item with only its stats, for the totals and item scores. Its class and slot are
 * none, so it never counts as a weapon.
 */
export function bonusItem(set: ItemSetData, bonus: SetBonus, setId: number): Item {
  return {
    id: -(setId * 100 + bonus.pieces),
    name: `${set.name} (${bonus.pieces})`,
    quality: 1,
    itemLevel: 0,
    requiredLevel: 0,
    inventoryType: 0,
    class: -1,
    subclass: 0,
    allowableClass: -1,
    allowableRace: -1,
    bonding: 0,
    maxCount: 0,
    stats: bonus.stats ?? {},
    ...(bonus.armor && { armor: bonus.armor }),
    ...(bonus.resistances && { resistances: bonus.resistances }),
    sources: [],
    phase: 0,
  }
}

/** The bonuses the worn items reach that have item stats, as items for the totals. */
export function setBonusItems(counts: Map<number, number>, sets: Record<number, ItemSetData>): Item[] {
  const out: Item[] = []
  for (const [id, count] of counts) {
    const set = sets[id]
    for (const bonus of set?.bonuses ?? []) if (bonus.pieces <= count && bonusCounts(bonus)) out.push(bonusItem(set!, bonus, id))
  }
  return out
}

/**
 * What wearing `item` adds in set bonuses, scored with `weights`: the bonuses it completes when the
 * other slots hold `others` of its set (`others` counts every other slot, not the one it goes in).
 */
export function setBonusScore(
  item: Pick<Item, 'itemSet'>,
  others: Map<number, number>,
  sets: Record<number, ItemSetData>,
  weights: Weights,
): number {
  const set = item.itemSet ? sets[item.itemSet] : undefined
  if (!set) return 0
  const pieces = (others.get(item.itemSet!) ?? 0) + 1
  let score = 0
  for (const bonus of set.bonuses) {
    if (bonus.pieces === pieces && bonusCounts(bonus)) score += itemScore(bonusItem(set, bonus, item.itemSet!), weights)
  }
  return score
}
