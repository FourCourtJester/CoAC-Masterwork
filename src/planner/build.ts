/**
 * A planned character: class, race and the item in each gear slot. Builds live in the URL (so a link
 * shares one) and in the browser's storage (so the planner reopens on the last one).
 */
import type { Item, Proficiency, Wield } from '../data/schema.ts'
import { parseWeights, serializeWeights, type Weights } from './statLines.ts'
import { parseTalents, serializeTalents, type TalentChoices } from './talents.ts'
import { parseRolls, serializeRolls } from './rolls.ts'
import { parseEnchants, serializeEnchants } from './enchants.ts'

export interface GearSlot {
  key: string
  label: string
  /** Inventory types the slot takes. */
  inventoryTypes: number[]
  /** Where it sits on the character sheet. */
  column: 'left' | 'right' | 'weapons'
  /** The game's picture for the empty slot (Interface\PaperDoll). */
  emptyIcon: string
  /** An icon to show, greyed, when the client has no `emptyIcon`. */
  emptyFallback?: string
}

/** The character sheet's slots, in the game's order. Shirt and tabard are left out. */
export const GEAR_SLOTS: GearSlot[] = [
  { key: 'head', label: 'Head', inventoryTypes: [1], column: 'left', emptyIcon: 'UI-PaperDoll-Slot-Head' },
  { key: 'neck', label: 'Neck', inventoryTypes: [2], column: 'left', emptyIcon: 'UI-PaperDoll-Slot-Neck' },
  { key: 'shoulder', label: 'Shoulder', inventoryTypes: [3], column: 'left', emptyIcon: 'UI-PaperDoll-Slot-Shoulder' },
  // The stock client draws the chest picture for the back slot; use a back picture if CoAC's client
  // has one, else a greyed cloak.
  { key: 'back', label: 'Back', inventoryTypes: [16], column: 'left', emptyIcon: 'UI-PaperDoll-Slot-Back', emptyFallback: 'INV_Misc_Cape_02' },
  { key: 'chest', label: 'Chest', inventoryTypes: [5, 20], column: 'left', emptyIcon: 'UI-PaperDoll-Slot-Chest' },
  { key: 'wrist', label: 'Wrist', inventoryTypes: [9], column: 'left', emptyIcon: 'UI-PaperDoll-Slot-Wrists' },
  { key: 'hands', label: 'Hands', inventoryTypes: [10], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Hands' },
  { key: 'waist', label: 'Waist', inventoryTypes: [6], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Waist' },
  { key: 'legs', label: 'Legs', inventoryTypes: [7], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Legs' },
  { key: 'feet', label: 'Feet', inventoryTypes: [8], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Feet' },
  { key: 'finger1', label: 'Finger', inventoryTypes: [11], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Finger' },
  { key: 'finger2', label: 'Finger', inventoryTypes: [11], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Finger' },
  { key: 'trinket1', label: 'Trinket', inventoryTypes: [12], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Trinket' },
  { key: 'trinket2', label: 'Trinket', inventoryTypes: [12], column: 'right', emptyIcon: 'UI-PaperDoll-Slot-Trinket' },
  // Main hand: one-hand, main-hand and two-hand weapons. Off hand: one-hand weapons (dual wield),
  // off-hand weapons, shields and held items, and two-hand weapons for a character with titan grip
  // (`canUse` checks). Ranged: bows, guns, crossbows, wands, thrown, relics.
  { key: 'mainHand', label: 'Main Hand', inventoryTypes: [13, 21, 17], column: 'weapons', emptyIcon: 'UI-PaperDoll-Slot-MainHand' },
  { key: 'offHand', label: 'Off Hand', inventoryTypes: [13, 22, 14, 23, 17], column: 'weapons', emptyIcon: 'UI-PaperDoll-Slot-SecondaryHand' },
  { key: 'ranged', label: 'Ranged', inventoryTypes: [15, 26, 25, 28], column: 'weapons', emptyIcon: 'UI-PaperDoll-Slot-Ranged' },
]

export const SLOT_KEYS = new Set(GEAR_SLOTS.map((s) => s.key))
const TWO_HAND = 17
const SHIELD = 14
const WEAPON = 2
const POLEARM = 6
const STAFF = 10
const FISHING_POLE = 20

/**
 * Whether a two-handed weapon may share the hands with another item (`Player::CanTitanGrip`): any
 * but a staff or a fishing pole, a polearm only when the grip allows polearms.
 */
export function canGrip(item: Item, wield: Wield = {}): boolean {
  if (!wield.titanGrip || item.class !== WEAPON || item.subclass === STAFF || item.subclass === FISHING_POLE) return false
  return item.subclass !== POLEARM || !!wield.polearms
}

/**
 * Whether `off` may go in the off hand beside the two-handed `main`: with titan grip, or a shield
 * beside a two-hander the character may pair with one (`Player::CanUseTwoHandWithShield`).
 */
export function fitsBeside(main: Item, off: Item, wield: Wield = {}): boolean {
  if (canGrip(main, wield)) return true
  return off.inventoryType === SHIELD && main.class === WEAPON && ((wield.shield ?? 0) & (1 << main.subclass)) !== 0
}

export interface Build {
  classId?: number
  raceId?: number
  specId?: number
  /** Item ID in each slot, by slot key. */
  gear: Record<string, number>
  /** Stat weights for scoring items. */
  weights?: Weights
  /** The rank chosen for each talent that changes stats, by talent ID. */
  talents?: TalentChoices
  /** The random roll ("of the Tiger") of the item in each slot that has one, by slot key. */
  rolls?: Record<string, string>
  /** The enchant (its spell ID) in each slot, by slot key: it stays when the slot's item changes. */
  enchants?: Record<string, number>
}

export const EMPTY_BUILD: Build = { gear: {} }

/**
 * Reads a build from URL parameters: c (class), r (race), s (spec), w (weights), t (talents),
 * x (rolls), e (enchants), and one per slot.
 */
export function parseBuild(params: URLSearchParams): Build {
  const id = (v: string | null) => {
    const n = Number(v)
    return v !== null && Number.isInteger(n) && n > 0 ? n : undefined
  }
  const gear: Record<string, number> = {}
  for (const slot of GEAR_SLOTS) {
    const item = id(params.get(slot.key))
    if (item !== undefined) gear[slot.key] = item
  }
  const classId = id(params.get('c'))
  const raceId = id(params.get('r'))
  const specId = id(params.get('s'))
  const weights = parseWeights(params.get('w'))
  const talents = parseTalents(params.get('t'))
  const rolls = parseRolls(params.get('x'), SLOT_KEYS)
  const enchants = parseEnchants(params.get('e'), SLOT_KEYS)
  return {
    ...(rolls && { rolls }),
    ...(enchants && { enchants }),
    ...(weights && { weights }),
    ...(talents && { talents }),
    ...(classId !== undefined && { classId }),
    ...(raceId !== undefined && { raceId }),
    ...(specId !== undefined && { specId }),
    gear,
  }
}

export function serializeBuild(build: Build): URLSearchParams {
  const p = new URLSearchParams()
  if (build.classId !== undefined) p.set('c', String(build.classId))
  if (build.raceId !== undefined) p.set('r', String(build.raceId))
  if (build.specId !== undefined) p.set('s', String(build.specId))
  for (const slot of GEAR_SLOTS) {
    const item = build.gear[slot.key]
    if (item !== undefined) p.set(slot.key, String(item))
  }
  if (build.weights && Object.keys(build.weights).length) p.set('w', serializeWeights(build.weights))
  if (build.talents && Object.keys(build.talents).length) p.set('t', serializeTalents(build.talents))
  if (build.rolls && Object.keys(build.rolls).length) p.set('x', serializeRolls(build.rolls))
  if (build.enchants && Object.keys(build.enchants).length) p.set('e', serializeEnchants(build.enchants))
  return p
}

export function isEmptyBuild(build: Build): boolean {
  return (
    build.classId === undefined &&
    build.raceId === undefined &&
    build.specId === undefined &&
    Object.keys(build.gear).length === 0
  )
}

/**
 * Puts `item` in `slot`, with its random roll (`roll`, a suffix) if it has one. A two-handed weapon
 * in the main hand empties the off hand, and an off-hand item takes the place of a two-handed
 * weapon, unless what the character can wield (`wield`) lets them go together. Enchants stay with
 * their slot unless it's left empty.
 */
export function equip(
  build: Build,
  slot: string,
  item: Item | undefined,
  itemsById: Map<number, Item>,
  roll?: string,
  wield?: Wield,
): Build {
  const gear = { ...build.gear }
  const rolls = { ...build.rolls }
  const enchants = { ...build.enchants }
  const clear = (s: string) => {
    delete gear[s]
    delete rolls[s]
  }
  // A slot left empty loses its enchant; a new item in it keeps the enchant.
  const empty = (s: string) => {
    clear(s)
    delete enchants[s]
  }
  clear(slot)
  if (item) {
    gear[slot] = item.id
    if (roll) rolls[slot] = roll
    const other = (s: string) => (gear[s] !== undefined ? itemsById.get(gear[s]) : undefined)
    if (slot === 'mainHand' && item.inventoryType === TWO_HAND) {
      const off = other('offHand')
      if (off && !fitsBeside(item, off, wield)) empty('offHand')
    }
    if (slot === 'offHand') {
      const main = other('mainHand')
      if (main?.inventoryType === TWO_HAND && !fitsBeside(main, item, wield)) empty('mainHand')
    }
  } else {
    delete enchants[slot]
  }
  const { rolls: _old, enchants: _oldEnchants, ...rest } = build
  return {
    ...rest,
    gear,
    ...(Object.keys(rolls).length && { rolls }),
    ...(Object.keys(enchants).length && { enchants }),
  }
}

/** Whether an allowable-class or allowable-race mask includes `id` (-1 and 0 mean everyone). */
export function maskAllows(mask: number, id: number): boolean {
  if (mask === -1 || mask === 0) return true
  return ((mask >>> 0) & (1 << (id - 1))) !== 0
}

/** Armor subclasses that need a proficiency (cloth, leather, mail, plate, shields). */
const ARMOR_WITH_PROFICIENCY = new Set([1, 2, 3, 4, 6])
/** Weapon subclasses that need a weapon skill (not miscellaneous or fishing poles). */
const WEAPONS_WITH_SKILL = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 15, 16, 18, 19])

/**
 * Whether a character may equip the item in `slot`: the item's own class and race restrictions,
 * and, when known, the class's armor and weapon proficiencies (a weapon in the off hand also
 * needs Dual Wield, from the class or its talents, and a two-handed one titan grip).
 */
export function canUse(
  item: Item,
  classId?: number,
  raceId?: number,
  proficiency?: Proficiency,
  slot?: string,
  wield?: Wield,
): boolean {
  if (slot === 'offHand' && item.inventoryType === TWO_HAND && !canGrip(item, wield)) return false
  if (classId !== undefined && !maskAllows(item.allowableClass, classId)) return false
  if (raceId !== undefined && !maskAllows(item.allowableRace, raceId)) return false
  if (!proficiency) return true
  if (item.class === 4 && ARMOR_WITH_PROFICIENCY.has(item.subclass) && !proficiency.armor.includes(item.subclass)) {
    return false
  }
  if (item.class === 2) {
    if (WEAPONS_WITH_SKILL.has(item.subclass) && !proficiency.weapons.includes(item.subclass)) return false
    if (slot === 'offHand' && !proficiency.dualWield && !wield?.dualWield) return false
  }
  return true
}

export { raceTraits, statTotals, type BonusKey, type Part, type StatTotals } from './totals.ts'
