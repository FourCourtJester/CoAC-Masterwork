/**
 * Display names for game enums used in item data. Values follow the 3.3.5 client that CoAC runs on.
 */
import { INVENTORY_TYPES, QUALITY_NAMES, type SourceType } from '../../coac-spellbook/schema/schema.ts'

export const ITEM_CLASS_WEAPON = 2
export const ITEM_CLASS_ARMOR = 4

export const WEAPON_SUBCLASSES: Record<number, string> = {
  0: 'Axe',
  1: 'Axe',
  2: 'Bow',
  3: 'Gun',
  4: 'Mace',
  5: 'Mace',
  6: 'Polearm',
  7: 'Sword',
  8: 'Sword',
  10: 'Staff',
  13: 'Fist Weapon',
  14: 'Miscellaneous',
  15: 'Dagger',
  16: 'Thrown',
  17: 'Spear',
  18: 'Crossbow',
  19: 'Wand',
  20: 'Fishing Pole',
}

export const ARMOR_SUBCLASSES: Record<number, string> = {
  0: 'Miscellaneous',
  1: 'Cloth',
  2: 'Leather',
  3: 'Mail',
  4: 'Plate',
  5: 'Buckler',
  6: 'Shield',
  7: 'Libram',
  8: 'Idol',
  9: 'Totem',
  10: 'Sigil',
}

/**
 * The order of the Type sort: armour by slot, then weapons by hand (one-hand before two-hand) and
 * the rest of the off hand and ranged slot.
 */
const TYPE_ORDER = [1, 2, 3, 16, 5, 20, 9, 10, 6, 7, 8, 11, 12, 4, 19, 13, 21, 22, 17, 14, 23, 15, 26, 25, 28]

/**
 * An item's type, for sorting and grouping a list by it ("One-Hand · Axe", "Two-Hand · Axe",
 * "Head · Plate"): its slot, then its weapon type or armour subclass.
 */
export function itemTypeGroup(item: { inventoryType: number; class: number; subclass: number }): { rank: number; label: string } {
  const slot = TYPE_ORDER.indexOf(item.inventoryType)
  const weapon = WEAPON_TYPES.findIndex((t) => t.matches.some(([c, sc]) => c === item.class && sc === item.subclass))
  const sub = weapon >= 0 ? weapon : item.subclass
  const name = subclassName(item.class, item.subclass)
  return {
    rank: (slot < 0 ? TYPE_ORDER.length : slot) * 100 + sub,
    label: name ? `${inventoryTypeName(item.inventoryType)} · ${name}` : inventoryTypeName(item.inventoryType),
  }
}

/** The subclass name shown on the right of the tooltip ("Plate", "Sword"). */
export function subclassName(itemClass: number, subclass: number): string | undefined {
  if (itemClass === ITEM_CLASS_WEAPON) return WEAPON_SUBCLASSES[subclass]
  if (itemClass === ITEM_CLASS_ARMOR && subclass !== 0) return ARMOR_SUBCLASSES[subclass]
  return undefined
}

export function inventoryTypeName(inventoryType: number): string {
  return INVENTORY_TYPES[inventoryType as keyof typeof INVENTORY_TYPES] ?? 'Unknown'
}

export function qualityName(quality: number): string {
  return QUALITY_NAMES[quality] ?? 'Unknown'
}

/**
 * The Slot filter: equipment slots as a player thinks of them. Armour slots, then exactly four
 * weapon slots. One Hand includes main-hand weapons; Off Hand includes shields and held-in-off-hand
 * items; Ranged includes bows, guns, crossbows, wands, thrown weapons and relics.
 */
export const SLOTS: { key: string; label: string; group: 'armor' | 'weapon'; inventoryTypes: number[] }[] = [
  { key: 'head', label: 'Head', group: 'armor', inventoryTypes: [1] },
  { key: 'neck', label: 'Neck', group: 'armor', inventoryTypes: [2] },
  { key: 'shoulder', label: 'Shoulder', group: 'armor', inventoryTypes: [3] },
  { key: 'back', label: 'Back', group: 'armor', inventoryTypes: [16] },
  { key: 'chest', label: 'Chest', group: 'armor', inventoryTypes: [5, 20] },
  { key: 'wrist', label: 'Wrist', group: 'armor', inventoryTypes: [9] },
  { key: 'hands', label: 'Hands', group: 'armor', inventoryTypes: [10] },
  { key: 'waist', label: 'Waist', group: 'armor', inventoryTypes: [6] },
  { key: 'legs', label: 'Legs', group: 'armor', inventoryTypes: [7] },
  { key: 'feet', label: 'Feet', group: 'armor', inventoryTypes: [8] },
  { key: 'finger', label: 'Finger', group: 'armor', inventoryTypes: [11] },
  { key: 'trinket', label: 'Trinket', group: 'armor', inventoryTypes: [12] },
  { key: 'shirt', label: 'Shirt', group: 'armor', inventoryTypes: [4] },
  { key: 'tabard', label: 'Tabard', group: 'armor', inventoryTypes: [19] },
  { key: 'one-hand', label: 'One Hand', group: 'weapon', inventoryTypes: [13, 21] },
  { key: 'two-hand', label: 'Two Hand', group: 'weapon', inventoryTypes: [17] },
  { key: 'off-hand', label: 'Off Hand', group: 'weapon', inventoryTypes: [22, 14, 23] },
  { key: 'ranged', label: 'Ranged', group: 'weapon', inventoryTypes: [15, 26, 25, 28] },
]

/**
 * The slot picker's hand filter for the main and off hand: what kind of item it is. One Hand
 * includes main-hand-only and off-hand-only weapons; Off-hand is the held items that aren't weapons.
 */
export const HANDS: { key: string; label: string; inventoryTypes: number[] }[] = [
  { key: 'one-hand', label: 'One Hand', inventoryTypes: [13, 21, 22] },
  { key: 'two-hand', label: 'Two Hand', inventoryTypes: [17] },
  { key: 'shield', label: 'Shield', inventoryTypes: [14] },
  { key: 'held', label: 'Off-hand', inventoryTypes: [23] },
]

/** Slot keys from older links, mapped to the current ones. */
export const LEGACY_SLOTS: Record<string, string> = { 'main-hand': 'one-hand', relic: 'ranged' }

/** The Armor type filter: armour classes (item class 4). */
export const ARMOR_TYPES: { key: string; label: string; subclass: number }[] = [
  { key: 'cloth', label: 'Cloth', subclass: 1 },
  { key: 'leather', label: 'Leather', subclass: 2 },
  { key: 'mail', label: 'Mail', subclass: 3 },
  { key: 'plate', label: 'Plate', subclass: 4 },
]

/**
 * The Weapon type filter, secondary to Slot. Axes, maces and swords cover both one- and two-handed
 * subclasses, since Slot already says which hand. Shields and relics are armour subclasses in the
 * game data but are chosen like weapons.
 */
export const WEAPON_TYPES: { key: string; label: string; matches: [itemClass: number, subclass: number][] }[] = [
  { key: 'axe', label: 'Axe', matches: [[2, 0], [2, 1]] },
  { key: 'mace', label: 'Mace', matches: [[2, 4], [2, 5]] },
  { key: 'sword', label: 'Sword', matches: [[2, 7], [2, 8]] },
  { key: 'dagger', label: 'Dagger', matches: [[2, 15]] },
  { key: 'fist', label: 'Fist Weapon', matches: [[2, 13]] },
  { key: 'polearm', label: 'Polearm', matches: [[2, 6]] },
  { key: 'staff', label: 'Staff', matches: [[2, 10]] },
  { key: 'spear', label: 'Spear', matches: [[2, 17]] },
  { key: 'bow', label: 'Bow', matches: [[2, 2]] },
  { key: 'gun', label: 'Gun', matches: [[2, 3]] },
  { key: 'crossbow', label: 'Crossbow', matches: [[2, 18]] },
  { key: 'wand', label: 'Wand', matches: [[2, 19]] },
  { key: 'thrown', label: 'Thrown', matches: [[2, 16]] },
  { key: 'shield', label: 'Shield', matches: [[4, 6]] },
  { key: 'libram', label: 'Libram', matches: [[4, 7]] },
  { key: 'idol', label: 'Idol', matches: [[4, 8]] },
  { key: 'totem', label: 'Totem', matches: [[4, 9]] },
  { key: 'sigil', label: 'Sigil', matches: [[4, 10]] },
  { key: 'misc', label: 'Miscellaneous', matches: [[2, 14]] },
]

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  upgrade: 'Upgrade',
  drop: 'Drop',
  object: 'Object',
  vendor: 'Vendor',
  quest: 'Quest',
  container: 'Container',
  crafted: 'Crafted',
}

export const DIFFICULTY_LABELS: Record<number, string> = {
  0: 'Normal',
  1: 'Heroic',
  2: 'Mythic',
  3: 'Ascended',
}

export const BONDING_LABELS: Record<number, string> = {
  1: 'Binds when picked up',
  2: 'Binds when equipped',
  3: 'Binds when used',
  4: 'Quest Item',
}

export const SOCKET_LABELS: Record<number, string> = {
  1: 'Meta Socket',
  2: 'Red Socket',
  4: 'Yellow Socket',
  8: 'Blue Socket',
}

export const DAMAGE_SCHOOLS: Record<number, string> = {
  0: '',
  1: 'Holy',
  2: 'Fire',
  3: 'Nature',
  4: 'Frost',
  5: 'Shadow',
  6: 'Arcane',
}

export const SPELL_TRIGGER_LABELS: Record<number, string> = {
  0: 'Use',
  1: 'Equip',
  2: 'Chance on hit',
}

/** A chance in percent: two decimals below 1% (0.18%), one above (12.4%). */
export function formatChance(percent: number): string {
  return `${percent < 1 ? percent.toFixed(2) : percent.toFixed(1)}%`
}
