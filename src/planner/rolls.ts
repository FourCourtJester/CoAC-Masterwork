/**
 * Random rolls ("of the Bear") on gear the planner equips: crafted gear on CoAC rolls one of a
 * group of bonuses. The planner lists every roll, scores an item at its best one, and keeps the
 * roll chosen for each slot. A roll is named by its suffix, which stays the same across data
 * updates.
 */
import { rollStats } from '../data/randomEnchant.ts'
import type { Item, ItemDataFile, StatKey } from '../data/schema.ts'

export interface Roll {
  /** The suffix ("of the Tiger"): the roll's key in saved characters and links. */
  suffix: string
  stats: Partial<Record<StatKey, number>>
  /** Chance to roll it, in percent: the sum over every row of the group with this suffix. */
  chance: number
}

/** Every roll an item can have, with its stats; empty for items without random rolls. */
export function itemRolls(item: Item, file: Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>): Roll[] {
  const random = item.randomEnchant
  if (!random) return []
  const options = (random.kind === 'property' ? file.randomEnchants : file.randomSuffixes)?.[random.group] ?? []
  // A group can list one suffix several times (+11 or +12 of each stat); each is a separate
  // chance, so the suffix's chance is their sum.
  const chances = new Map<string, number>()
  for (const o of options) chances.set(o.suffix, (chances.get(o.suffix) ?? 0) + o.chance)
  const seen = new Set<string>()
  return options.flatMap((o) => {
    if (seen.has(o.suffix)) return []
    seen.add(o.suffix)
    const stats = rollStats(o, file.enchantments ?? {}, random.kind === 'suffix' ? random.factor : undefined)
    return Object.keys(stats).length ? [{ suffix: o.suffix, stats, chance: chances.get(o.suffix)! }] : []
  })
}

/** The item as rolled: the suffix on its name and the roll's stats added to its own. */
export function withRoll(item: Item, roll: Pick<Roll, 'suffix' | 'stats'> | undefined): Item {
  if (!roll) return item
  const stats = { ...item.stats }
  for (const [k, v] of Object.entries(roll.stats) as [StatKey, number][]) stats[k] = (stats[k] ?? 0) + v
  // The roll is settled: its tooltip shouldn't promise a "<Random enchantment>".
  const { randomEnchant: _settled, ...rest } = item
  return { ...rest, name: `${item.name} ${roll.suffix}`, stats }
}

/** Rolls in a share link: `shoulder~of the Tiger;head~of the Bear`. */
export function serializeRolls(rolls: Record<string, string>): string {
  return Object.entries(rolls)
    .map(([slot, suffix]) => `${slot}~${suffix}`)
    .join(';')
}

export function parseRolls(text: string | null, slots: Set<string>): Record<string, string> | undefined {
  if (!text) return undefined
  const out: Record<string, string> = {}
  for (const part of text.split(';')) {
    const i = part.indexOf('~')
    if (i <= 0) continue
    const slot = part.slice(0, i)
    const suffix = part.slice(i + 1).trim()
    if (slots.has(slot) && suffix) out[slot] = suffix
  }
  return Object.keys(out).length ? out : undefined
}

/** Keeps known slots with a suffix. */
export function cleanRolls(raw: unknown, slots: Set<string>): Record<string, string> | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) if (slots.has(k) && typeof v === 'string' && v) out[k] = v
  return Object.keys(out).length ? out : undefined
}
