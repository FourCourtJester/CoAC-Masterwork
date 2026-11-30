/**
 * Display names for game enums used in item data. Values follow the 3.3.5 client that CoA runs on.
 */
import { INVENTORY_TYPES, QUALITY_NAMES, type SourceType } from './schema.ts'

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

/** Equipment slots as a player thinks of them, grouping inventory types that share a slot. */
export const SLOTS: { key: string; label: string; inventoryTypes: number[] }[] = [
  { key: 'head', label: 'Head', inventoryTypes: [1] },
  { key: 'neck', label: 'Neck', inventoryTypes: [2] },
  { key: 'shoulder', label: 'Shoulder', inventoryTypes: [3] },
  { key: 'back', label: 'Back', inventoryTypes: [16] },
  { key: 'chest', label: 'Chest', inventoryTypes: [5, 20] },
  { key: 'wrist', label: 'Wrist', inventoryTypes: [9] },
  { key: 'hands', label: 'Hands', inventoryTypes: [10] },
  { key: 'waist', label: 'Waist', inventoryTypes: [6] },
  { key: 'legs', label: 'Legs', inventoryTypes: [7] },
  { key: 'feet', label: 'Feet', inventoryTypes: [8] },
  { key: 'finger', label: 'Finger', inventoryTypes: [11] },
  { key: 'trinket', label: 'Trinket', inventoryTypes: [12] },
  { key: 'one-hand', label: 'One-Hand', inventoryTypes: [13] },
  { key: 'main-hand', label: 'Main Hand', inventoryTypes: [21] },
  { key: 'off-hand', label: 'Off Hand', inventoryTypes: [14, 22, 23] },
  { key: 'two-hand', label: 'Two-Hand', inventoryTypes: [17] },
  { key: 'ranged', label: 'Ranged', inventoryTypes: [15, 25, 26] },
  { key: 'relic', label: 'Relic', inventoryTypes: [28] },
  { key: 'ammo', label: 'Ammo', inventoryTypes: [24] },
  { key: 'shirt', label: 'Shirt', inventoryTypes: [4] },
  { key: 'tabard', label: 'Tabard', inventoryTypes: [19] },
]

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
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
