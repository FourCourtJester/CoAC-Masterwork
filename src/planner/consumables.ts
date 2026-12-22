/**
 * Consumables in the planner: a flask or a battle and a guardian elixir, one food, and an oil or
 * stone on each weapon, the ranged one too, as the server stacks them. They count in the Stats view under Consumables;
 * item scores leave them out.
 */
import { STAT_LABELS, type Consumable, type ConsumableKind, type Item, type Resistance, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import { maskAllows } from './build.ts'
import { itemScore, type Weights } from './statLines.ts'
import { CONSUMABLES, type SourcedEffect } from './talents.ts'

export type ConsumableSlot = 'flask' | 'battle' | 'guardian' | 'food' | 'mainHand' | 'offHand' | 'ranged'

/** The consumable (its item ID) in each slot. */
export type ConsumableChoices = Partial<Record<ConsumableSlot, number>>

/** The slots in the view's order, which is also a share link's. */
export const CONSUMABLE_SLOTS: { key: ConsumableSlot; label: string; kind: ConsumableKind }[] = [
  { key: 'flask', label: 'Flask', kind: 'flask' },
  { key: 'battle', label: 'Battle elixir', kind: 'battleElixir' },
  { key: 'guardian', label: 'Guardian elixir', kind: 'guardianElixir' },
  { key: 'food', label: 'Food', kind: 'food' },
  { key: 'mainHand', label: 'Main hand', kind: 'weapon' },
  { key: 'offHand', label: 'Off hand', kind: 'weapon' },
  { key: 'ranged', label: 'Ranged', kind: 'weapon' },
]

const SLOT_KEYS = new Set<string>(CONSUMABLE_SLOTS.map((s) => s.key))
const ITEM_CLASS_WEAPON = 2

/**
 * Puts `id` in `slot` (none clears it). A flask takes the place of both elixirs, and an elixir
 * that of a flask.
 */
export function chooseConsumable(choices: ConsumableChoices, slot: ConsumableSlot, id: number | undefined): ConsumableChoices {
  const next = { ...choices }
  if (id === undefined) delete next[slot]
  else {
    next[slot] = id
    if (slot === 'flask') {
      delete next.battle
      delete next.guardian
    } else if (slot === 'battle' || slot === 'guardian') delete next.flask
  }
  return next
}

/** Whether a weapon oil or stone goes on `weapon`: a weapon, of a kind it names. */
export function fitsWeapon(c: Consumable, weapon: Item | undefined): boolean {
  if (!weapon || weapon.class !== ITEM_CLASS_WEAPON) return false
  return c.weapons === undefined || (c.weapons & (1 << weapon.subclass)) !== 0
}

/** Whether the character can have `c` in `slot`: its kind, its class, and for oils the weapon there. */
export function consumableFits(c: Consumable, slot: ConsumableSlot, classId: number | undefined, equipped: Map<string, Item>): boolean {
  const def = CONSUMABLE_SLOTS.find((s) => s.key === slot)
  if (!def || c.kind !== def.kind) return false
  if (c.classMask !== undefined && classId !== undefined && !maskAllows(c.classMask, classId)) return false
  // The server procs a coating on the ranged weapon with ranged attacks. An oil that names no
  // weapons is left off it: only one naming bows, guns or crossbows is meant for one.
  if (c.kind === 'weapon') return (slot !== 'ranged' || c.weapons !== undefined) && fitsWeapon(c, equipped.get(slot))
  return true
}

/** The chosen consumables that count: those that exist, fit, and keep to the stacking rules. */
export function activeConsumables(
  choices: ConsumableChoices | undefined,
  byId: Map<number, Consumable>,
  classId: number | undefined,
  equipped: Map<string, Item>,
): Map<ConsumableSlot, Consumable> {
  const out = new Map<ConsumableSlot, Consumable>()
  for (const { key } of CONSUMABLE_SLOTS) {
    const id = choices?.[key]
    const c = id !== undefined ? byId.get(id) : undefined
    if (c && consumableFits(c, key, classId, equipped)) out.set(key, c)
  }
  // A link or an old save might hold both: the flask wins.
  if (out.has('flask')) {
    out.delete('battle')
    out.delete('guardian')
  }
  return out
}

/** What the active consumables add, for the totals. */
export function consumableStatEffects(active: Map<ConsumableSlot, Consumable>): SourcedEffect[] {
  return [...active.values()].flatMap((c) => c.effects.map((e) => ({ ...e, source: CONSUMABLES })))
}

/** A consumable's flat stats and resistances, as an item's: for scoring and short summaries. */
export function consumableStats(c: Consumable): Pick<Item, 'stats' | 'resistances'> {
  const stats: Item['stats'] = {}
  const resistances: NonNullable<Item['resistances']> = {}
  for (const e of c.effects) {
    if (e.percent || e.from || e.notCounted) continue
    if (e.target in STAT_LABELS) {
      const k = e.target as StatKey
      stats[k] = (stats[k] ?? 0) + e.value
    } else if (e.target.endsWith('Resistance')) {
      const r = e.target.slice(0, -'Resistance'.length) as Resistance
      resistances[r] = (resistances[r] ?? 0) + e.value
    }
  }
  return Object.keys(resistances).length ? { stats, resistances } : { stats }
}

/** A consumable's score by the weights: its flat stats, as an item's would be. */
export function consumableScore(c: Consumable, weights: Weights): number {
  return itemScore(consumableStats(c) as Item, weights)
}

/** Keeps known slots holding whole, positive item IDs. */
export function cleanConsumables(raw: unknown): ConsumableChoices | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: ConsumableChoices = {}
  for (const [k, v] of Object.entries(raw)) {
    if (SLOT_KEYS.has(k) && typeof v === 'number' && Number.isInteger(v) && v > 0) out[k as ConsumableSlot] = v
  }
  return Object.keys(out).length ? out : undefined
}

/** Consumables in a share link: item IDs in `CONSUMABLE_SLOTS` order, split by dots (`13510...13931`). */
export function serializeConsumables(choices: ConsumableChoices): string {
  const parts = CONSUMABLE_SLOTS.map(({ key }) => (choices[key] !== undefined ? String(choices[key]) : ''))
  while (parts.length && !parts[parts.length - 1]) parts.pop()
  return parts.join('.')
}

export function parseConsumables(text: string | null): ConsumableChoices | undefined {
  if (!text) return undefined
  const parts = text.split('.')
  return cleanConsumables(Object.fromEntries(CONSUMABLE_SLOTS.map(({ key }, i) => [key, Number(parts[i] || NaN)])))
}
