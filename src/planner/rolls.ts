/**
 * Random rolls ("of the Bear") on gear the planner equips: crafted gear on CoAC rolls one of a
 * group of bonuses. The planner lists every roll, scores an item at its best one, and keeps the
 * roll chosen for each slot. A roll is named by its suffix, which stays the same across data
 * updates.
 */
import { rollStats } from '../data/randomEnchant.ts'
import type { Item, ItemDataFile, Resistance, StatKey } from '../data/schema.ts'

type Stats = Partial<Record<StatKey, number>>
type Resistances = Partial<Record<Resistance, number>>

export interface Roll {
  /** The suffix ("of the Tiger"): the roll's key in saved characters and links. */
  suffix: string
  /** Its stats; when the suffix comes in several versions, each stat at its highest. */
  stats: Partial<Record<StatKey, number>>
  /** When the suffix comes in several versions: each stat at its lowest, for the range shown. */
  low?: Partial<Record<StatKey, number>>
  /** Its resistances ("of Frost Resistance"), each at its highest like `stats`. */
  resistances?: Resistances
  /** Each resistance at its lowest, when the versions differ. */
  lowResistances?: Resistances
  /** Chance to roll it, in percent: the sum over every version. */
  chance: number
  /** The game's IDs of its versions, lowest first: share links write the first. */
  ids: number[]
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
  const bySuffix = new Map<string, { chance: number; ids: number[]; versions: { stats: Stats; resistances: Resistances }[] }>()
  for (const o of options) {
    const entry = bySuffix.get(o.suffix) ?? { chance: 0, ids: [], versions: [] }
    entry.chance += o.chance
    if (o.id !== undefined) entry.ids.push(o.id)
    entry.versions.push({ stats: rollStats(o, file.enchantments ?? {}, factor), resistances: rollResistances(o.enchantments, file) })
    bySuffix.set(o.suffix, entry)
  }
  return [...bySuffix].flatMap(([suffix, { chance, ids, versions }]) => {
    const [stats, low] = range(versions.map((v) => v.stats))
    const [resistances, lowResistances] = range(versions.map((v) => v.resistances))
    // Resistance-only rolls ("of Frost Resistance", Dragoneye Coif) are rolls too.
    if (!stats && !resistances) return []
    return [
      {
        suffix,
        stats: stats ?? {},
        chance,
        ids: ids.sort((a, b) => a - b),
        ...(low && { low }),
        ...(resistances && { resistances }),
        ...(lowResistances && { lowResistances }),
      },
    ]
  })
}

/** Resistances from a roll's enchantments: random properties only, suffixes carry none. */
function rollResistances(ids: number[], file: Pick<ItemDataFile, 'enchantments'>): Resistances {
  const out: Resistances = {}
  for (const id of ids) {
    for (const [k, v] of Object.entries(file.enchantments?.[id]?.resistances ?? {}) as [Resistance, number][]) {
      out[k] = (out[k] ?? 0) + v
    }
  }
  return out
}

/**
 * Each value at its highest over the versions, and at its lowest when any differs; undefined
 * when the versions have no values.
 */
function range<K extends string>(versions: Partial<Record<K, number>>[]): [Partial<Record<K, number>>?, Partial<Record<K, number>>?] {
  const keys = [...new Set(versions.flatMap((v) => Object.keys(v) as K[]))]
  if (!keys.length) return []
  const high: Partial<Record<K, number>> = {}
  const low: Partial<Record<K, number>> = {}
  for (const k of keys) {
    const values = versions.map((v) => v[k] ?? 0)
    high[k] = Math.max(...values)
    low[k] = Math.min(...values)
  }
  return [high, keys.some((k) => low[k] !== high[k]) ? low : undefined]
}

/** The item as rolled: the suffix on its name and the roll's stats added to its own. */
export function withRoll(item: Item, roll: Pick<Roll, 'suffix' | 'stats' | 'resistances'> | undefined): Item {
  if (!roll) return item
  const stats = { ...item.stats }
  for (const [k, v] of Object.entries(roll.stats) as [StatKey, number][]) stats[k] = (stats[k] ?? 0) + v
  // The roll is settled: its tooltip shouldn't promise a "<Random enchantment>".
  const { randomEnchant: _settled, ...rest } = item
  const rolled: Item = { ...rest, name: `${item.name} ${roll.suffix}`, stats }
  if (roll.resistances) {
    const resistances = { ...item.resistances }
    for (const [k, v] of Object.entries(roll.resistances) as [Resistance, number][]) resistances[k] = (resistances[k] ?? 0) + v
    rolled.resistances = resistances
  }
  return rolled
}

/**
 * Rolls in share links go by the game's ID for the roll, which needs the item data to read and
 * write: this looks them up.
 */
export interface RollIds {
  /** The ID to write for an item's roll, by its suffix; undefined when the data has none. */
  idOf(itemId: number, suffix: string): number | undefined
  /** The suffix of an item's roll, by any of its versions' IDs. */
  suffixOf(itemId: number, rollId: number): string | undefined
}

export function rollIds(itemsById: Map<number, Item>, file: Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>): RollIds {
  const rollsOf = (itemId: number) => {
    const item = itemsById.get(itemId)
    return item ? itemRolls(item, file) : []
  }
  return {
    idOf: (itemId, suffix) => rollsOf(itemId).find((r) => r.suffix === suffix)?.ids[0],
    suffixOf: (itemId, rollId) => rollsOf(itemId).find((r) => r.ids.includes(rollId))?.suffix,
  }
}

/**
 * Rolls by name, `shoulder~of the Tiger;head~of the Bear`: older links, and newer ones for a roll
 * without an ID in the data.
 */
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

/**
 * The item in each slot as rolled: a random roll's suffix and stats on top of the item's own.
 * Slots whose item the data doesn't have are left out.
 */
export function equippedItems(
  gear: Record<string, number>,
  rolls: Record<string, string> | undefined,
  itemsById: Map<number, Item>,
  file: Pick<ItemDataFile, 'enchantments' | 'randomEnchants' | 'randomSuffixes'>,
): Map<string, Item> {
  const equipped = new Map<string, Item>()
  for (const [key, id] of Object.entries(gear)) {
    const item = itemsById.get(id)
    if (!item) continue
    const suffix = rolls?.[key]
    equipped.set(key, withRoll(item, suffix ? itemRolls(item, file).find((r) => r.suffix === suffix) : undefined))
  }
  return equipped
}
