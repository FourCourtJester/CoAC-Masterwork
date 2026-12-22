/**
 * Enchants in the planner: one per gear slot, kept by the slot rather than the item, so swapping a
 * cloak keeps the cloak's enchant. An enchant counts only while the slot's item can take it.
 */
import { INVENTORY_TYPES, type Enchant, type Item } from '../../coac-spellbook/schema/schema.ts'
import { itemStatsShort } from '../items/statText.ts'

/** Whether `enchant` can go on `item`: its item class, and the subclasses and inventory types it names. */
export function enchantFits(
  enchant: Pick<Enchant, 'itemClass' | 'subclassMask' | 'inventoryTypeMask'>,
  item: Pick<Item, 'class' | 'subclass' | 'inventoryType'>,
): boolean {
  if (enchant.itemClass !== item.class) return false
  if (enchant.subclassMask && !(enchant.subclassMask & (1 << item.subclass))) return false
  if (enchant.inventoryTypeMask && !(enchant.inventoryTypeMask & (1 << item.inventoryType))) return false
  return true
}

const PRIMARY_STATS = ['strength', 'agility', 'stamina', 'intellect', 'spirit'] as const

/**
 * The enchant in a few words, for the gear slot: "+4 Stats" when it raises every primary stat alike,
 * its stats short ("9 Str · 4 Sta") when they are all it does, else its own text ("Crusader", "+30 Armor").
 */
export function enchantShort(enchant: Enchant): string {
  if (enchant.partial || enchant.armor) return enchant.text
  const stats = enchant.stats ?? {}
  const all = stats.strength ?? 0
  const allStats =
    all > 0 &&
    !enchant.resistances &&
    Object.keys(stats).length === PRIMARY_STATS.length &&
    PRIMARY_STATS.every((k) => stats[k] === all)
  if (allStats) return `+${all} Stats`
  return itemStatsShort(enchant) || enchant.text
}

/** Two-handed weapon subclasses: axes, maces and swords, polearms, staves and spears. */
const TWO_HAND_SUBCLASSES = (1 << 1) | (1 << 5) | (1 << 6) | (1 << 8) | (1 << 10) | (1 << 17)
/** Bows, guns, thrown weapons, crossbows and wands. */
const RANGED_SUBCLASSES = (1 << 2) | (1 << 3) | (1 << 16) | (1 << 18) | (1 << 19)
const SHIELD_SUBCLASSES = (1 << 5) | (1 << 6)
/** Librams, idols, totems and sigils. */
const RELIC_SUBCLASSES = (1 << 7) | (1 << 8) | (1 << 9) | (1 << 10)
/** Inventory types only weapons have (bows, thrown, guns and wands): armor masks that name them mean nothing. */
const RANGED_INVENTORY_TYPES = new Set([15, 25, 26])
const INVENTORY_TYPE_RELIC = 28

/** The slots enchants go on, in the character sheet's order, for the item browser's filter. */
export const ENCHANT_SLOTS = [
  'Head',
  'Shoulder',
  'Back',
  'Chest',
  'Wrist',
  'Hands',
  'Waist',
  'Legs',
  'Feet',
  'Finger',
  'Weapon',
  'Two-Hand',
  'Shield',
  'Off Hand',
  'Ranged',
  'Relic',
  'Armor',
] as const

/** Where an enchant goes, as slots a player knows: "Chest", "Two-Hand", "Ranged" (scopes). */
export function enchantSlots(enchant: Enchant): string[] {
  const subclasses = enchant.subclassMask ?? 0
  if (enchant.itemClass === 2) {
    if (subclasses && !(subclasses & ~RANGED_SUBCLASSES)) return ['Ranged']
    if (subclasses && !(subclasses & ~TWO_HAND_SUBCLASSES)) return ['Two-Hand']
    return ['Weapon']
  }
  if (enchant.inventoryTypeMask) {
    const names = new Set<string>()
    for (const [type, name] of Object.entries(INVENTORY_TYPES)) {
      if (!(enchant.inventoryTypeMask & (1 << Number(type)))) continue
      // Cloak linings name the ranged and relic slots too, but only fit cloth: go by what fits.
      if (RANGED_INVENTORY_TYPES.has(Number(type))) continue
      if (Number(type) === INVENTORY_TYPE_RELIC && subclasses && !(subclasses & RELIC_SUBCLASSES)) continue
      // A robe is a chest; shields and held items are off hands.
      names.add(name === 'Robe' ? 'Chest' : name === 'Held In Off-hand' ? 'Off Hand' : name)
    }
    return ENCHANT_SLOTS.filter((s) => names.has(s))
  }
  if (subclasses && !(subclasses & ~SHIELD_SUBCLASSES)) return ['Shield']
  return ['Armor']
}

/** The skill its recipe needs (300 for an Enchanting 300 recipe); 0 for enchants nobody crafts. */
export function enchantRank(enchant: Enchant): number {
  return Math.max(0, ...enchant.sources.map((s) => s.skillRank ?? 0), enchant.requiredSkill?.rank ?? 0)
}

/** The order enchants list in when nothing else sorts them: highest recipe skill first, then by name. */
export function byEnchantRank(a: Enchant, b: Enchant): number {
  return enchantRank(b) - enchantRank(a) || a.name.localeCompare(b.name)
}

/**
 * The enchant as an item with only its stats, for the totals and item scores. Its class and slot
 * are none, so it never counts as a weapon.
 */
export function enchantItem(enchant: Enchant): Item {
  return {
    id: -enchant.id,
    name: enchant.name,
    quality: 1,
    itemLevel: 0,
    requiredLevel: enchant.requiredLevel ?? 0,
    inventoryType: 0,
    ...(enchant.icon && { icon: enchant.icon }),
    class: -1,
    subclass: 0,
    allowableClass: -1,
    allowableRace: -1,
    bonding: 0,
    maxCount: 0,
    stats: enchant.stats,
    ...(enchant.armor && { armor: enchant.armor }),
    ...(enchant.resistances && { resistances: enchant.resistances }),
    sources: enchant.sources,
    phase: enchant.phase,
  }
}

/** The enchant in each slot that its item can take, by slot key. */
export function appliedEnchants(
  enchants: Record<string, number> | undefined,
  equipped: Map<string, Item>,
  enchantsById: Map<number, Enchant>,
): Map<string, Enchant> {
  const out = new Map<string, Enchant>()
  for (const [slot, id] of Object.entries(enchants ?? {})) {
    const enchant = enchantsById.get(id)
    const item = equipped.get(slot)
    if (enchant && item && enchantFits(enchant, item)) out.set(slot, enchant)
  }
  return out
}

/** Enchants in links from before 2026-12-04: `wrist~20010;back~13882`, by slot and spell ID. */
export function parseEnchants(text: string | null, slots: Set<string>): Record<string, number> | undefined {
  if (!text) return undefined
  const out: Record<string, number> = {}
  for (const part of text.split(';')) {
    const [slot, raw] = part.split('~')
    const id = Number(raw)
    if (slot && slots.has(slot) && Number.isInteger(id) && id > 0) out[slot] = id
  }
  return Object.keys(out).length ? out : undefined
}

/** Keeps known slots with a spell ID, for saved characters. */
export function cleanEnchants(raw: unknown, slots: Set<string>): Record<string, number> | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: Record<string, number> = {}
  for (const [slot, id] of Object.entries(raw)) {
    if (slots.has(slot) && typeof id === 'number' && Number.isInteger(id) && id > 0) out[slot] = id
  }
  return Object.keys(out).length ? out : undefined
}
