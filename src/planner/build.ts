/**
 * A planned character: class, race and the item in each gear slot. Builds live in the URL (so a link
 * shares one) and in the browser's storage (so the planner reopens on the last one).
 */
import type { CharacterData, ClassInfo, Item, PrimaryStats, Proficiency, Resistance, StatKey, TalentEffect } from '../data/schema.ts'
import { dps } from '../browser/query.ts'
import { parseWeights, serializeWeights, type Weights } from './statLines.ts'
import { parseTalents, serializeTalents, type TalentChoices } from './talents.ts'
import { parseRolls, serializeRolls } from './rolls.ts'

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
  // off-hand weapons, shields and held items. Ranged: bows, guns, crossbows, wands, thrown, relics.
  { key: 'mainHand', label: 'Main Hand', inventoryTypes: [13, 21, 17], column: 'weapons', emptyIcon: 'UI-PaperDoll-Slot-MainHand' },
  { key: 'offHand', label: 'Off Hand', inventoryTypes: [13, 22, 14, 23], column: 'weapons', emptyIcon: 'UI-PaperDoll-Slot-SecondaryHand' },
  { key: 'ranged', label: 'Ranged', inventoryTypes: [15, 26, 25, 28], column: 'weapons', emptyIcon: 'UI-PaperDoll-Slot-Ranged' },
]

export const SLOT_KEYS = new Set(GEAR_SLOTS.map((s) => s.key))
const TWO_HAND = 17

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
}

export const EMPTY_BUILD: Build = { gear: {} }

/** Reads a build from URL parameters: c (class), r (race), s (spec), w (weights), t (talents), and one per slot. */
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
  return {
    ...(rolls && { rolls }),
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
 * weapon.
 */
export function equip(build: Build, slot: string, item: Item | undefined, itemsById: Map<number, Item>, roll?: string): Build {
  const gear = { ...build.gear }
  const rolls = { ...build.rolls }
  const clear = (s: string) => {
    delete gear[s]
    delete rolls[s]
  }
  clear(slot)
  if (item) {
    gear[slot] = item.id
    if (roll) rolls[slot] = roll
    if (slot === 'mainHand' && item.inventoryType === TWO_HAND) clear('offHand')
    if (slot === 'offHand') {
      const main = gear.mainHand !== undefined ? itemsById.get(gear.mainHand) : undefined
      if (main?.inventoryType === TWO_HAND) clear('mainHand')
    }
  }
  const { rolls: _old, ...rest } = build
  return { ...rest, gear, ...(Object.keys(rolls).length && { rolls }) }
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
 * needs Dual Wield).
 */
export function canUse(
  item: Item,
  classId?: number,
  raceId?: number,
  proficiency?: Proficiency,
  slot?: string,
): boolean {
  if (classId !== undefined && !maskAllows(item.allowableClass, classId)) return false
  if (raceId !== undefined && !maskAllows(item.allowableRace, raceId)) return false
  if (!proficiency) return true
  if (item.class === 4 && ARMOR_WITH_PROFICIENCY.has(item.subclass) && !proficiency.armor.includes(item.subclass)) {
    return false
  }
  if (item.class === 2) {
    if (WEAPONS_WITH_SKILL.has(item.subclass) && !proficiency.weapons.includes(item.subclass)) return false
    if (slot === 'offHand' && !proficiency.dualWield) return false
  }
  return true
}

/** Talent bonuses counted in percentage points (crit, hit...), expertise points or defense skill. */
export type BonusKey =
  | 'hitMelee'
  | 'hitSpell'
  | 'critMelee'
  | 'critSpell'
  | 'hasteMelee'
  | 'hasteSpell'
  | 'dodge'
  | 'parry'
  | 'block'
  | 'expertise'
  | 'defense'

export interface StatTotals {
  primary: PrimaryStats
  health: number
  mana: number
  armor: number
  resistances: Partial<Record<Resistance, number>>
  /** Every other item stat (ratings, attack power, spell power...), summed over the gear and talents. */
  other: Partial<Record<StatKey, number>>
  /** Talent bonuses that aren't ratings: added to what the ratings come to. */
  bonus: Partial<Record<BonusKey, number>>
  /** The best melee weapon's damage per second (the main hand, usually). */
  weaponDps: number
}

const BONUS_KEYS = new Set<string>(['hitMelee', 'hitSpell', 'critMelee', 'critSpell', 'hasteMelee', 'hasteSpell', 'dodge', 'parry', 'block', 'expertise', 'defense'])
/** Ranged weapon inventory types: not counted in weapon DPS. */
const RANGED_TYPES = new Set([15, 25, 26, 28])

const PRIMARY = ['strength', 'agility', 'stamina', 'intellect', 'spirit'] as const

/**
 * Base stats (class and race) plus gear and talents. Health and mana follow the game: the first 20
 * stamina give 1 health each and the rest 10; the first 20 intellect give 1 mana each and the rest
 * 15. Armor includes 2 per agility. Talents add their points first, then their percentages apply
 * (+10% Stamina counts the gear's stamina too). Effects marked not counted are left out.
 */
export function statTotals(
  cls: ClassInfo | undefined,
  race: CharacterData['races'][number] | undefined,
  gear: Item[],
  talents: TalentEffect[] = [],
): StatTotals {
  const primary: PrimaryStats = { strength: 0, agility: 0, stamina: 0, intellect: 0, spirit: 0 }
  for (const k of PRIMARY) primary[k] = (cls?.base[k] ?? 0) + (race?.stats[k] ?? 0)
  let bonusHealth = 0
  let bonusMana = 0
  let armor = 0
  const resistances: StatTotals['resistances'] = {}
  const other: StatTotals['other'] = {}
  for (const item of gear) {
    armor += item.armor ?? 0
    for (const [k, v] of Object.entries(item.stats) as [StatKey, number][]) {
      if ((PRIMARY as readonly string[]).includes(k)) primary[k as keyof PrimaryStats] += v
      else if (k === 'health') bonusHealth += v
      else if (k === 'mana') bonusMana += v
      else other[k] = (other[k] ?? 0) + v
    }
    for (const [k, v] of Object.entries(item.resistances ?? {}) as [Resistance, number][]) {
      resistances[k] = (resistances[k] ?? 0) + v
    }
  }
  // Talents: points first, then percentages.
  const bonus: StatTotals['bonus'] = {}
  const pct: Partial<Record<string, number>> = {}
  for (const e of talents) {
    if (e.notCounted) continue
    if (e.percent) {
      pct[e.target] = (pct[e.target] ?? 0) + e.value
      continue
    }
    const t = e.target
    if (t === 'allStats') for (const k of PRIMARY) primary[k] += e.value
    else if ((PRIMARY as readonly string[]).includes(t)) primary[t as keyof PrimaryStats] += e.value
    else if (t === 'health') bonusHealth += e.value
    else if (t === 'mana') bonusMana += e.value
    else if (t === 'armor') armor += e.value
    else if (t.endsWith('Resistance') && !t.endsWith('Rating')) {
      const r = t.slice(0, -'Resistance'.length) as Resistance
      resistances[r] = (resistances[r] ?? 0) + e.value
    } else if (BONUS_KEYS.has(t)) bonus[t as BonusKey] = (bonus[t as BonusKey] ?? 0) + e.value
    else if (t !== 'other') other[t as StatKey] = (other[t as StatKey] ?? 0) + e.value
  }
  for (const k of PRIMARY) {
    const p = (pct[k] ?? 0) + (pct.allStats ?? 0)
    if (p) primary[k] = Math.round(primary[k] * (1 + p / 100))
  }
  if (pct.attackPower) other.attackPower = Math.round((other.attackPower ?? 0) * (1 + pct.attackPower / 100))

  const fromStat = (value: number, perPoint: number) => Math.min(value, 20) + Math.max(value - 20, 0) * perPoint
  let health = cls ? cls.base.health + fromStat(primary.stamina, 10) + bonusHealth : 0
  let mana = cls && cls.base.mana > 0 ? cls.base.mana + fromStat(primary.intellect, 15) + bonusMana : 0
  armor += primary.agility * 2
  if (pct.health) health = Math.round(health * (1 + pct.health / 100))
  if (pct.mana && mana) mana = Math.round(mana * (1 + pct.mana / 100))
  if (pct.armor) armor = Math.round(armor * (1 + pct.armor / 100))
  const weaponDps = Math.max(0, ...gear.filter((i) => i.class === 2 && !RANGED_TYPES.has(i.inventoryType)).map(dps))
  return { primary, health, mana, armor, resistances, other, bonus, weaponDps }
}
