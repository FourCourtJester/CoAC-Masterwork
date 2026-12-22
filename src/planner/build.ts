/**
 * A planned character: class, race and the item in each gear slot. Builds live in the URL (so a link
 * shares one) and in the browser's storage (so the planner reopens on the last one).
 */
import type { ClassInfo, Enchant, Item, Proficiency, Wield } from '../../coac-spellbook/schema/schema.ts'
import { parseWeights, serializeWeights, type Weights } from './statLines.ts'
import { parseTalents, serializeTalents, type TalentChoices } from './talents.ts'
import { parseRolls, type RollIds, serializeRolls } from './rolls.ts'
import { enchantFits, parseEnchants } from './enchants.ts'
import { parseConsumables, serializeConsumables, type ConsumableChoices } from './consumables.ts'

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
  /**
   * The saved character's ID (`Character.id`), in share links as i: a link back from Hourglass
   * names the character it was made from, so its weights go on that one (`matchCharacter`).
   */
  id?: string
  /** The character's name, in share links: the shared dialog starts with it. */
  name?: string
  /** The character's description ("ZG set"), in share links as d: at most `DESCRIPTION_MAX` characters. */
  description?: string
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
  /** Flask or elixirs, food and weapon oils, by consumable slot. */
  consumables?: ConsumableChoices
}

export const EMPTY_BUILD: Build = { gear: {} }

/** The longest description a share link carries; Hourglass reads d= up to the same length. */
export const DESCRIPTION_MAX = 80

/** What a character ID in a link may be: `newCharacterId`'s are a letter and base-36 digits. */
const CHARACTER_ID = /^[A-Za-z0-9_-]{1,40}$/

const description = (text: string | null | undefined) => text?.trim().slice(0, DESCRIPTION_MAX).trim()

/** Translates what the game's add-on writes in a link into the planner's IDs (see `parseBuild`). */
export interface LinkIds {
  /** A class by its token ("BARBARIAN"). */
  classOf(token: string): number | undefined
  /** A race by its token, the race's file name ("NightElf", "Scourge"). */
  raceOf(token: string): number | undefined
  /**
   * The enchanting spell (`Enchant.id`) for a SpellItemEnchantment ID on `item`: one enchantment can
   * be several slots' spells (+7 Strength is Greater Strength on bracers and on gloves).
   */
  enchantOf(enchantment: number, item?: number): number | undefined
}

/**
 * The stock races' tokens (`UnitRace`'s second value): fixed since the original game, so kept here
 * rather than in the data.
 */
export const RACE_TOKENS: Record<string, number> = {
  HUMAN: 1,
  ORC: 2,
  DWARF: 3,
  NIGHTELF: 4,
  SCOURGE: 5,
  UNDEAD: 5,
  TAUREN: 6,
  GNOME: 7,
  TROLL: 8,
  GOBLIN: 9,
  BLOODELF: 10,
  DRAENEI: 11,
}

type LinkEnchant = Pick<Enchant, 'id' | 'enchantment' | 'itemClass' | 'subclassMask' | 'inventoryTypeMask'>

export function linkIds(
  file: { characters?: { classes: Pick<ClassInfo, 'id' | 'token'>[] }; enchants?: LinkEnchant[] },
  itemsById?: Map<number, Pick<Item, 'class' | 'subclass' | 'inventoryType'>>,
): LinkIds {
  const classes = new Map<string, number>()
  for (const c of file.characters?.classes ?? []) if (c.token) classes.set(c.token.toUpperCase(), c.id)
  // Several spells can put on one enchantment (a recipe and a scroll, or one per slot): the lowest
  // spell ID that fits the item wins, else the lowest.
  const enchants = new Map<number, LinkEnchant[]>()
  for (const e of [...(file.enchants ?? [])].sort((a, b) => a.id - b.id)) {
    if (e.enchantment === undefined) continue
    const list = enchants.get(e.enchantment)
    if (list) list.push(e)
    else enchants.set(e.enchantment, [e])
  }
  return {
    classOf: (token) => classes.get(token.toUpperCase()),
    raceOf: (token) => RACE_TOKENS[token.toUpperCase()],
    enchantOf: (enchantment, item) => {
      const list = enchants.get(enchantment)
      if (!list) return undefined
      const target = item !== undefined ? itemsById?.get(item) : undefined
      return ((target && list.find((e) => enchantFits(e, target))) || list[0])?.id
    },
  }
}

/**
 * Reads a build from a share link's parameters: i (character ID), n (name), d (description), c (class), r (race), s (spec), g (gear), w
 * (weights), t (talents), k (consumables), and x for rolls the data has no ID for. v is the data
 * version the link was made with (`ItemDataFile.dataVersion`), for other tools reading the link;
 * the planner itself doesn't need it. `g` lists the slots in
 * `GEAR_SLOTS` order, split by dots, each as `item-roll+enchant` with the roll and enchant left out
 * when there are none: `g=19372.19377..19436-1095+2621`. Rolls go by the game's ID, which `rollIds`
 * turns back into a suffix; without it they're dropped.
 *
 * Links from before 2026-12-04 have no `g`: a parameter per slot, rolls by name in x, and enchants
 * in e. Those still open.
 *
 * Links from the Masterwork add-on (`src=addon`, docs/addon.md) differ in two ways, which
 * `linkIds` translates: c and r are the game's tokens (`c=BARBARIAN&r=NightElf`), and an enchant is
 * the SpellItemEnchantment ID after `*` (`19372*1900`), not the enchanting spell after `+`. An
 * unknown token or enchantment is dropped.
 */
export function parseBuild(params: URLSearchParams, rollIds?: RollIds, linkIds?: LinkIds): Build {
  const id = (v: string | null | undefined) => {
    const n = Number(v)
    return v !== null && v !== undefined && v !== '' && Number.isInteger(n) && n > 0 ? n : undefined
  }
  const gear: Record<string, number> = {}
  let rolls = parseRolls(params.get('x'), SLOT_KEYS)
  let enchants: Record<string, number> | undefined
  const g = params.get('g')
  if (g !== null) {
    // A link's `+` reads back as a space.
    const parts = g.replace(/ /g, '+').split('.')
    GEAR_SLOTS.forEach((slot, i) => {
      const m = /^(\d*)(?:-(\d+))?(?:([+*])(\d+))?$/.exec(parts[i] ?? '')
      if (!m) return
      const item = id(m[1])
      if (item !== undefined) {
        gear[slot.key] = item
        const roll = id(m[2])
        const suffix = roll !== undefined ? rollIds?.suffixOf(item, roll) : undefined
        if (suffix) rolls = { ...rolls, [slot.key]: suffix }
      }
      const given = id(m[4])
      const enchant = given !== undefined && m[3] === '*' ? linkIds?.enchantOf(given, item) : given
      if (enchant !== undefined) enchants = { ...enchants, [slot.key]: enchant }
    })
  } else {
    for (const slot of GEAR_SLOTS) {
      const item = id(params.get(slot.key))
      if (item !== undefined) gear[slot.key] = item
    }
    enchants = parseEnchants(params.get('e'), SLOT_KEYS)
  }
  // A roll needs its item.
  if (rolls) {
    rolls = Object.fromEntries(Object.entries(rolls).filter(([slot]) => gear[slot] !== undefined))
    if (!Object.keys(rolls).length) rolls = undefined
  }
  const characterId = params.get('i')?.trim()
  const name = params.get('n')?.trim()
  const desc = description(params.get('d'))
  const token = (v: string | null, of: ((token: string) => number | undefined) | undefined) =>
    v && /^[a-z_]+$/i.test(v) ? of?.(v) : undefined
  const classId = id(params.get('c')) ?? token(params.get('c'), linkIds?.classOf)
  const raceId = id(params.get('r')) ?? token(params.get('r'), linkIds?.raceOf)
  const specId = id(params.get('s'))
  const weights = parseWeights(params.get('w'))
  const talents = parseTalents(params.get('t'))
  const consumables = parseConsumables(params.get('k'))
  return {
    ...(characterId && CHARACTER_ID.test(characterId) && { id: characterId }),
    ...(name && { name }),
    ...(desc && { description: desc }),
    ...(rolls && { rolls }),
    ...(enchants && { enchants }),
    ...(weights && { weights }),
    ...(talents && { talents }),
    ...(consumables && { consumables }),
    ...(classId !== undefined && { classId }),
    ...(raceId !== undefined && { raceId }),
    ...(specId !== undefined && { specId }),
    gear,
  }
}

/**
 * A build as a share link's query string (see `parseBuild`). Written by hand: URLSearchParams would
 * escape the `+` between an item and its enchant. A roll with no ID in `rollIds` (or none given)
 * goes in x by name.
 */
export function serializeBuild(build: Build, rollIds?: RollIds, dataVersion?: string): string {
  const parts: string[] = []
  if (build.id && CHARACTER_ID.test(build.id)) parts.push(`i=${build.id}`)
  const name = build.name?.trim()
  if (name) parts.push(`n=${encodeURIComponent(name)}`)
  const desc = description(build.description)
  if (desc) parts.push(`d=${encodeURIComponent(desc)}`)
  if (build.classId !== undefined) parts.push(`c=${build.classId}`)
  if (build.raceId !== undefined) parts.push(`r=${build.raceId}`)
  if (build.specId !== undefined) parts.push(`s=${build.specId}`)
  const named: Record<string, string> = {}
  const slots = GEAR_SLOTS.map((slot) => {
    const item = build.gear[slot.key]
    const suffix = build.rolls?.[slot.key]
    const enchant = build.enchants?.[slot.key]
    let text = item !== undefined ? String(item) : ''
    if (item !== undefined && suffix) {
      const roll = rollIds?.idOf(item, suffix)
      if (roll !== undefined) text += `-${roll}`
      else named[slot.key] = suffix
    }
    if (enchant !== undefined) text += `+${enchant}`
    return text
  })
  while (slots.length && !slots[slots.length - 1]) slots.pop()
  if (slots.length) parts.push(`g=${slots.join('.')}`)
  if (build.weights && Object.keys(build.weights).length) parts.push(`w=${serializeWeights(build.weights)}`)
  if (build.talents && Object.keys(build.talents).length) parts.push(`t=${serializeTalents(build.talents)}`)
  if (build.consumables && Object.keys(build.consumables).length) parts.push(`k=${serializeConsumables(build.consumables)}`)
  if (Object.keys(named).length) parts.push(`x=${encodeURIComponent(serializeRolls(named))}`)
  if (dataVersion) parts.push(`v=${encodeURIComponent(dataVersion)}`)
  return parts.join('&')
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

/** Armor subclasses that need a proficiency (cloth, leather, mail, plate, shields, and relics: librams, idols, totems, sigils). */
const ARMOR_WITH_PROFICIENCY = new Set([1, 2, 3, 4, 6, 7, 8, 9, 10])
/** Weapon subclasses that need a weapon skill (not miscellaneous or fishing poles). */
const WEAPONS_WITH_SKILL = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 15, 16, 18, 19])

/**
 * Whether a character may equip the item in `slot`: the item's own class and race restrictions,
 * and, when known, the class's armor and weapon proficiencies, with those its talents teach (a
 * weapon in the off hand also needs Dual Wield, from the class or its talents, and a two-handed one
 * titan grip).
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
  const knows = (own: number[], taught: number[] | undefined) => own.includes(item.subclass) || !!taught?.includes(item.subclass)
  if (item.class === 4 && ARMOR_WITH_PROFICIENCY.has(item.subclass) && !knows(proficiency.armor, wield?.armor)) return false
  if (item.class === 2) {
    if (WEAPONS_WITH_SKILL.has(item.subclass) && !knows(proficiency.weapons, wield?.weapons)) return false
    if (slot === 'offHand' && !proficiency.dualWield && !wield?.dualWield) return false
  }
  return true
}

export { raceTraits, statTotals, type BonusKey, type Part, type StatTotals } from './totals.ts'
