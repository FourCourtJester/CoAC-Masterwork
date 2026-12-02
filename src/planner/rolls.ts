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
  /** Its stats; when the suffix comes in several versions, each stat at its highest. */
  stats: Partial<Record<StatKey, number>>
  /** When the suffix comes in several versions: each stat at its lowest, for the range shown. */
  low?: Partial<Record<StatKey, number>>
  /** Chance to roll it, in percent: the sum over every version. */
  chance: number
}

/** Every roll an item can have, with its stats; empty for items without random rolls. */
export function itemRolls(item: Item, file: Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>): Roll[] {
  const random = item.randomEnchant
  if (!random) return []
  const options = (random.kind === 'property' ? file.randomEnchants : file.randomSuffixes)?.[random.group] ?? []
  // A group can list one suffix several times: heroic Vice Grips' "of the Bear" is +11 or +12 of
  // Strength and of Stamina, four versions. They are one roll here: its chance is their sum, it
  // shows each stat's range, and it counts at the top of it.
  const factor = random.kind === 'suffix' ? random.factor : undefined
  const bySuffix = new Map<string, { chance: number; versions: Partial<Record<StatKey, number>>[] }>()
  for (const o of options) {
    const entry = bySuffix.get(o.suffix) ?? { chance: 0, versions: [] }
    entry.chance += o.chance
    entry.versions.push(rollStats(o, file.enchantments ?? {}, factor))
    bySuffix.set(o.suffix, entry)
  }
  return [...bySuffix].flatMap(([suffix, { chance, versions }]) => {
    const keys = [...new Set(versions.flatMap((v) => Object.keys(v) as StatKey[]))]
    if (!keys.length) return []
    const stats: Partial<Record<StatKey, number>> = {}
    const low: Partial<Record<StatKey, number>> = {}
    for (const k of keys) {
      const values = versions.map((v) => v[k] ?? 0)
      stats[k] = Math.max(...values)
      low[k] = Math.min(...values)
    }
    const varies = keys.some((k) => low[k] !== stats[k])
    return [{ suffix, stats, chance, ...(varies && { low }) }]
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
