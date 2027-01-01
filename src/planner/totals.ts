/**
 * A character's totals, worked out the way the server does (StatSystem.cpp): base stats, race,
 * gear, talents and racials, then what each stat converts to (attack power, crit, dodge, health,
 * mana, regeneration). CoAC's classes follow stock 3.3.5's formulas; a few have attack power of
 * their own, and the rest borrow those of the standard class they're built on (`fallback`).
 */
import { CONSUMABLES, type SourcedEffect } from './talents.ts'
import type { ClassInfo, Item, PrimaryStats, RaceInfo, RaceTrait, Resistance, StatKey, StatSource, TalentEffect } from '../../coac-spellbook/schema/schema.ts'
import { dps } from '../browser/query.ts'

/** Talent bonuses counted in percentage points (crit, hit...), expertise points or defense skill. */
export type BonusKey =
  | 'hitMelee'
  | 'hitSpell'
  | 'critMelee'
  | 'critRanged'
  | 'critSpell'
  | 'hasteMelee'
  | 'hasteSpell'
  | 'dodge'
  | 'parry'
  | 'block'
  | 'expertise'
  | 'defense'
  | 'armorPenetration'

/** One part of a total: where some of it comes from ("Gear", "Agility"), or what a stat gives. */
export interface Part {
  label: string
  value: number
  /** In percentage points (crit chance); points otherwise. */
  percent?: true
}

/** The totals that have a breakdown. */
export type PartKey =
  | keyof PrimaryStats
  | 'health'
  | 'mana'
  | 'armor'
  | 'attackPower'
  | 'rangedAttackPower'
  | 'spellPower'
  | 'spellHealing'
  | 'blockValue'
  | 'critMelee'
  | 'critRanged'
  | 'dodge'
  | 'parry'
  | 'block'
  | 'manaRegen'

export interface StatTotals {
  primary: PrimaryStats
  health: number
  mana: number
  armor: number
  resistances: Partial<Record<Resistance, number>>
  /**
   * Every other item stat (ratings, attack power, spell power...), summed over the gear and the
   * points talents add, with the ratings stats give (Agility to crit rating). The finished figures
   * (attack power from Strength, say) are below.
   */
  other: Partial<Record<StatKey, number>>
  /** The part of `other` that consumables give (a weapon oil's crit rating). */
  fromConsumables: Partial<Record<StatKey, number>>
  /**
   * Talent and racial bonuses that aren't ratings: added to what the ratings come to. `critMelee`
   * is melee crit; `critRanged` ranged, which is the same unless a bonus needs a weapon.
   */
  bonus: Partial<Record<BonusKey, number>>
  /**
   * Where each bonus comes from: "Talents", or a racial by name ("Heroic Presence (racial)").
   * Haste's sources multiply, like `bonus.hasteMelee` and `bonus.hasteSpell` (`multiplyPercents`).
   */
  bonusParts: Partial<Record<BonusKey, Part[]>>
  /** Bonuses waiting for a weapon the character doesn't hold (Mace Specialization without a mace). */
  unheld: UnheldBonus[]
  /** The best melee weapon's damage per second (the main hand, usually). */
  weaponDps: number
  /** Each hand's weapon's damage per second, and the ranged weapon's: 0 without one. */
  mainHandDps: number
  offHandDps: number
  rangedDps: number
  attackPower: number
  rangedAttackPower: number
  spellPower: number
  /** Bonus healing: spell power and healing-only gear. */
  spellHealing: number
  blockValue: number
  /** Chance to crit with melee and ranged attacks, in percent; missing without the class's crit table. */
  critMelee?: number
  critRanged?: number
  /** Chance to dodge, parry and block, in percent; parry and block only for classes that can. */
  dodge?: number
  parry?: number
  block?: number
  /**
   * Dodge and parry as the game's character sheet shows them: the same sources added up without
   * diminishing returns (PLAYER_DODGE_PERCENTAGE). The server rolls `dodge` and `parry`
   * (GetRealDodge, GetRealParry); set only where they differ.
   */
  sheet?: { dodge?: number; parry?: number }
  /** Avoidance the class never has: it can't parry, or can't block (no Block spell or no shields). */
  cannot?: { parry?: true; block?: true }
  /** Mana regenerated every 5 seconds, while not casting and while casting; mana classes only. */
  manaRegen?: { notCasting: number; casting: number }
  /** Where each total comes from, for its tooltip. */
  parts: Partial<Record<PartKey, Part[]>>
  /** What each primary stat gives: attack power, crit, health... */
  gives: Partial<Record<keyof PrimaryStats, Part[]>>
  /**
   * Spell power and spell crit for some schools of magic only (Lorescribe's Holy spell power), on
   * top of `spellPower` and spell crit: by school, where they come from.
   */
  schools: Partial<Record<Resistance, SchoolBonus>>
}

/** What a school of magic's spells get on top of every spell's. */
export interface SchoolBonus {
  spellPower?: Part[]
  critSpell?: Part[]
}

/** The schools of magic by their bit in a SpellSchoolMask (1 is physical). */
export const SCHOOL_BITS: [number, Resistance][] = [
  [2, 'holy'],
  [4, 'fire'],
  [8, 'nature'],
  [16, 'frost'],
  [32, 'shadow'],
  [64, 'arcane'],
]

export const PRIMARY = ['strength', 'agility', 'stamina', 'intellect', 'spirit'] as const
const BONUS_KEYS = new Set<string>(['hitMelee', 'hitSpell', 'critMelee', 'critRanged', 'critSpell', 'hasteMelee', 'hasteSpell', 'dodge', 'parry', 'block', 'expertise', 'defense', 'armorPenetration'])
/**
 * Haste bonuses: the server applies each one to the swing and cast speed by itself
 * (Unit::ApplyAttackTimePercentMod, ApplyCastTimePercentMod), so they multiply: 10% and 10% make
 * 21%. Each is kept as `(factor - 1) * 100`.
 */
const MULTIPLIED = new Set<string>(['hasteMelee', 'hasteSpell'])
/** What a haste aura of `value`% multiplies speed by: a slow of x% multiplies the time by 1 + x%. */
export const hasteFactor = (value: number) => (value >= 0 ? 1 + value / 100 : 1 / (1 - value / 100))
/** Haste percentages, already worked out (`(factor - 1) * 100`), applied one after another. */
export const multiplyPercents = (...values: number[]) => (values.reduce((f, v) => f * (1 + v / 100), 1) - 1) * 100
/** Ranged weapon inventory types: not counted in weapon DPS. */
export const RANGED_TYPES = new Set([15, 25, 26, 28])
/** Spellbook's next data adds `armorPenetrationRating` (Dark Soul); the pinned schema lacks it. */
type Source = StatSource | 'armorPenetrationRating'
const STAT_NAMES: Record<Source, string> = {
  strength: 'Strength',
  agility: 'Agility',
  stamina: 'Stamina',
  intellect: 'Intellect',
  spirit: 'Spirit',
  intellectMana: 'Intellect',
  armor: 'Armor',
  attackPower: 'Attack Power',
  dodgeParryRating: 'Dodge and Parry Rating',
  critSpellRating: 'Spell Crit Rating',
  blockRating: 'Block Rating',
  armorPenetrationRating: 'Armor Penetration Rating',
}
/** Stat sources worked out from the totals, not a primary stat: their shares come later. */
const isPrimarySource = (s: Source | undefined) => s === undefined || s === 'intellectMana' || (PRIMARY as readonly string[]).includes(s)

const WARRIOR = 1
const PALADIN = 2
const HUNTER = 3
const ROGUE = 4
const PRIEST = 5
const DEATH_KNIGHT = 6
const SHAMAN = 7
const MAGE = 8
const WARLOCK = 9
const DRUID = 11
const BARBARIAN = 12
const BLOODMAGE = 20
const STARCALLER = 26
const SUN_CLERIC = 27
const REAPER = 30

/** Melee attack power: level × `level` + Strength × `str` + Agility × `agi` + `flat`. */
interface ApFormula {
  level: number
  str: number
  agi: number
  flat: number
}

/**
 * Player::UpdateAttackPowerAndDamage: a few CoAC classes by their own ID (the Bloodmage, class 20,
 * gets the rogue's), the rest by the standard class they follow. Out of forms.
 */
function meleeFormula(cls: ClassInfo): ApFormula {
  const own: Record<number, ApFormula> = {
    [BARBARIAN]: { level: 3, str: 1, agi: 1, flat: -20 },
    [REAPER]: { level: 2, str: 2, agi: 1, flat: -20 },
    [SUN_CLERIC]: { level: 0, str: 2, agi: 0, flat: -10 },
    [STARCALLER]: { level: 0, str: 1, agi: 1, flat: -20 },
    [BLOODMAGE]: { level: 2, str: 1, agi: 1, flat: -20 },
  }
  if (own[cls.id]) return own[cls.id]!
  const fb = cls.fallback ?? cls.id
  if ([PALADIN, DEATH_KNIGHT, WARRIOR].includes(fb)) return { level: 3, str: 2, agi: 0, flat: -20 }
  if ([HUNTER, SHAMAN, ROGUE].includes(fb)) return { level: 2, str: 1, agi: 1, flat: -20 }
  if (fb === DRUID) return { level: 0, str: 2, agi: 0, flat: -20 }
  return { level: 0, str: 1, agi: 0, flat: -10 }
}

/** Ranged attack power, by the class followed. */
function rangedFormula(cls: ClassInfo): ApFormula {
  const fb = cls.fallback ?? cls.id
  if (fb === HUNTER) return { level: 2, str: 0, agi: 1, flat: -10 }
  if (fb === ROGUE || fb === WARRIOR) return { level: 1, str: 0, agi: 1, flat: -10 }
  return { level: 0, str: 0, agi: 1, flat: -10 }
}

/**
 * Player::GetDodgeFromAgility and the diminishing returns of Player::UpdateDodgePercentage, by
 * the class followed: base dodge, Agility's dodge against its crit, and the cap and k of the
 * diminishing curve.
 */
const DODGE: Record<number, { base: number; ratio: number; cap: number; k: number }> = {
  [WARRIOR]: { base: 0.03664, ratio: 0.85, cap: 88.129021, k: 0.956 },
  [PALADIN]: { base: 0.034943, ratio: 1.0, cap: 88.129021, k: 0.956 },
  [HUNTER]: { base: -0.040873, ratio: 1.11, cap: 145.560408, k: 0.988 },
  [ROGUE]: { base: 0.020957, ratio: 2.0, cap: 145.560408, k: 0.988 },
  [PRIEST]: { base: 0.034178, ratio: 1.0, cap: 150.37594, k: 0.983 },
  [DEATH_KNIGHT]: { base: 0.03664, ratio: 0.85, cap: 88.129021, k: 0.956 },
  [SHAMAN]: { base: 0.02108, ratio: 1.6, cap: 145.560408, k: 0.988 },
  [MAGE]: { base: 0.036587, ratio: 1.0, cap: 150.37594, k: 0.983 },
  [WARLOCK]: { base: 0.024211, ratio: 0.97, cap: 150.37594, k: 0.983 },
  [DRUID]: { base: 0.056097, ratio: 2.0, cap: 116.890707, k: 0.972 },
}

/** Player::UpdateParryPercentage's cap, by class; the k is the dodge curve's. */
const PARRY_CAP: Record<number, number> = {
  [WARRIOR]: 47.003525,
  [PALADIN]: 47.003525,
  [DEATH_KNIGHT]: 47.003525,
  [HUNTER]: 145.560408,
  [ROGUE]: 145.560408,
  [SHAMAN]: 145.560408,
}

/** The class whose parry curve applies: the Sun Cleric's is the paladin's; casters use the hunter's. */
function parryClass(cls: ClassInfo): number {
  if (cls.id === SUN_CLERIC) return PALADIN
  const fb = cls.fallback ?? cls.id
  return [DRUID, PRIEST, MAGE, WARLOCK].includes(fb) ? HUNTER : fb
}

/** Health from Stamina: 1 a point for the first 20, then 10. */
export const staminaHealth = (sta: number) => Math.min(sta, 20) + Math.max(sta - 20, 0) * 10
/** Mana from Intellect: 1 a point for the first 20, then 15. */
export const intellectMana = (int: number) => Math.min(int, 20) + Math.max(int - 20, 0) * 15

/** The race's passives that change stats and that the class has (some are for a few classes). */
export function raceTraits(cls: ClassInfo | undefined, race: RaceInfo | undefined): RaceTrait[] {
  return (race?.traits ?? []).filter(
    (t) => cls === undefined || t.classMask === undefined || ((t.classMask >>> 0) & (1 << (cls.id - 1))) !== 0,
  )
}

/** Diminishing returns on avoidance: what `dim` points come to under a cap of `cap`. */
const diminish = (dim: number, cap: number, k: number) => (dim ? (dim * cap) / (dim + cap * k) : 0)

/** Sums of parts, merged by label, dropping zeros. */
function partList(parts: (Part | false | undefined)[]): Part[] {
  const out: Part[] = []
  for (const p of parts) {
    if (!p || !p.value) continue
    const same = out.find((o) => o.label === p.label)
    if (same) same.value += p.value
    else out.push({ ...p })
  }
  return out
}

/** "a", "a and b", "a, b and c". */
export const joinList = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

/**
 * A bonus that needs a weapon in `slot`, or in any hand or the ranged slot (`held`): one in `weapons`
 * (bits 1 << weapon subclass).
 */
export interface UnheldBonus {
  label: string
  target: BonusKey
  value: number
  weapons: number
  slot: 'mainHand' | 'ranged' | 'held'
}

/** Ranged weapons' subclasses: bow, gun, thrown, crossbow, wand. */
const RANGED_WEAPONS = (1 << 2) | (1 << 3) | (1 << 16) | (1 << 18) | (1 << 19)

/** The weapons the character holds, for bonuses that need one (Mace Specialization), and each one's DPS. */
export interface Wielded {
  mainHand?: Item
  offHand?: Item
  ranged?: Item
}

/** Whether `item` is one of the weapons in `mask` (bits 1 << weapon subclass). */
const fitsWeapons = (mask: number, item: Item | undefined) => item?.class === 2 && (mask & (1 << item.subclass)) !== 0

/** Shields' armor subclass. */
const SHIELD = 6

/** Whether the class can block: it has the Block spell and can wear shields (known only from client data). */
function classBlocks(cls: ClassInfo | undefined): boolean {
  const p = cls?.proficiency
  if (!p) return true
  return p.canBlock !== false && (p.canBlock === undefined || p.armor.includes(SHIELD))
}

/**
 * Base stats (class and race) plus gear, talents and the race's racials, at `level`. A bonus
 * needing a weapon counts for the attacks made with one that fits, as the server does: expertise
 * and hit for the main hand, crit for the main hand (melee) and the ranged slot (ranged). The
 * order is the server's:
 *
 * - A primary stat is ((base + race + gear) × base percentages + talent points + stats from other
 *   stats) × other percentages, each percentage multiplying (two +10% give +21%).
 * - Health is (base health + gear's) × base percentages, plus talent points, Stamina's health
 *   (1 for each of the first 20 points, 10 after) and health from other stats, times percentages.
 *   Mana alike, with Intellect's 15 a point; classes without mana have none.
 * - Armor is gear's armor (times base percentages) plus 2 per Agility and talent points, times
 *   percentages.
 * - Attack power is the class's base (level, Strength, Agility) plus gear and talents, times
 *   percentages; ranged has its own base.
 * - Crit, dodge, parry and block are the class's base plus Agility, ratings and talents; dodge from
 *   bonus Agility, dodge rating and defense, and parry, lose some to diminishing returns.
 *
 * Effects marked not counted, and the catch-all `other`, are left out.
 */
export function statTotals(
  cls: ClassInfo | undefined,
  race: RaceInfo | undefined,
  gear: Item[],
  talents: SourcedEffect[] = [],
  level = 60,
  wielded: Wielded = {},
): StatTotals {
  const racials = raceTraits(cls, race).flatMap((t) => t.effects.map((e) => ({ e, source: `${t.name} (racial)` })))
  const all = [...talents.map((e) => ({ e, source: e.source ?? 'Talents' })), ...racials]
  const effects = all.filter(({ e }) => !e.notCounted && !e.schools && e.target !== 'other')
  // Bonuses for some schools of magic: counted on their own lines, switched on or not.
  const schoolEffects = all.filter(({ e }) => e.schools && (!e.notCounted || e.notCounted === 'school'))

  // Gear.
  const gearPrimary: PrimaryStats = { strength: 0, agility: 0, stamina: 0, intellect: 0, spirit: 0 }
  let gearHealth = 0
  let gearMana = 0
  let gearArmor = 0
  let gearBlock = 0
  const gearOther: Partial<Record<StatKey, number>> = {}
  const resistances: StatTotals['resistances'] = {}
  for (const item of gear) {
    gearArmor += item.armor ?? 0
    gearBlock += item.block ?? 0
    for (const [k, v] of Object.entries(item.stats) as [StatKey, number][]) {
      if ((PRIMARY as readonly string[]).includes(k)) gearPrimary[k as keyof PrimaryStats] += v
      else if (k === 'health') gearHealth += v
      else if (k === 'mana') gearMana += v
      else gearOther[k] = (gearOther[k] ?? 0) + v
    }
    for (const [k, v] of Object.entries(item.resistances ?? {}) as [Resistance, number][]) {
      resistances[k] = (resistances[k] ?? 0) + v
    }
  }

  // Talents and racials: points, percentages of the base, percentages of the total, and points
  // from another stat.
  const flat: Partial<Record<string, number>> = {}
  const basePct: Partial<Record<string, number>> = {}
  const totalPct: Partial<Record<string, number>> = {}
  /** The sources ("Talents", "Endurance (racial)") touching each target. */
  const touched = new Map<string, Set<string>>()
  const bonusParts: StatTotals['bonusParts'] = {}
  /** Haste factors: in all, and by source. */
  const factors: Partial<Record<string, number>> = {}
  const factorsBySource: Partial<Record<string, Map<string, number>>> = {}
  const unheld: UnheldBonus[] = []
  const fromStat: TalentEffect[] = []
  /** Points consumables add to each target. */
  const consumableFlat: Partial<Record<string, number>> = {}
  for (const { e, source } of effects) {
    let targets: string[] = e.target === 'allStats' ? [...PRIMARY] : [e.target]
    // Only while a fitting weapon is held anywhere: then in full.
    if (e.held !== undefined && ![wielded.mainHand, wielded.offHand, wielded.ranged].some((w) => fitsWeapons(e.held!, w))) {
      if (BONUS_KEYS.has(e.target) && !e.from && !e.percent) {
        unheld.push({ label: source, target: e.target as BonusKey, value: e.value, weapons: e.held, slot: 'held' })
      }
      continue
    }
    if (e.weapons !== undefined && !e.from && !e.percent) {
      // Crit for melee and ranged attacks alike, unless it needs a weapon: then for the attacks
      // made with one that fits. Expertise and hit go by the main hand.
      const ranged = e.target === 'critMelee' ? e.weapons & RANGED_WEAPONS : 0
      const melee = e.weapons & ~RANGED_WEAPONS
      targets = []
      const check = (weapons: number, slot: 'mainHand' | 'ranged', target: string) => {
        if (fitsWeapons(weapons, wielded[slot])) targets.push(target)
        else if (BONUS_KEYS.has(target)) unheld.push({ label: source, target: target as BonusKey, value: e.value, weapons, slot })
      }
      if (melee) check(melee, 'mainHand', e.target)
      if (ranged) check(ranged, 'ranged', 'critRanged')
    } else if (e.target === 'critMelee') targets = ['critMelee', 'critRanged']
    for (const t of targets) {
      touched.set(t, (touched.get(t) ?? new Set()).add(source))
      if (e.from) fromStat.push({ ...e, target: t as TalentEffect['target'] })
      else if (e.percent) {
        const into = e.base ? basePct : totalPct
        into[t] = (into[t] ?? 1) * (1 + e.value / 100)
      } else if (MULTIPLIED.has(t)) {
        const f = hasteFactor(e.value)
        factors[t] = (factors[t] ?? 1) * f
        flat[t] = (factors[t] - 1) * 100
        const bySource = (factorsBySource[t] ??= new Map())
        bySource.set(source, (bySource.get(source) ?? 1) * f)
        bonusParts[t as BonusKey] = partList([...bySource].map(([label, f]) => ({ label, value: (f - 1) * 100 })))
      } else {
        flat[t] = (flat[t] ?? 0) + e.value
        if (source === CONSUMABLES) consumableFlat[t] = (consumableFlat[t] ?? 0) + e.value
        if (BONUS_KEYS.has(t)) bonusParts[t as BonusKey] = partList([...(bonusParts[t as BonusKey] ?? []), { label: source, value: e.value }])
      }
    }
  }
  const bm = (t: string) => basePct[t] ?? 1
  const tm = (t: string) => totalPct[t] ?? 1
  const fl = (t: string) => flat[t] ?? 0
  /** Who adds to `t`: "Talents", "Endurance (racial)", or several. */
  const label = (t: string) => joinList([...(touched.get(t) ?? ['Talents'])])
  /**
   * What talents, racials and consumables add to `t` (`own`), as parts: consumables' points on their
   * own, the rest under who else adds to it.
   */
  const ownParts = (t: string, own: number): Part[] => {
    const consumed = Math.min(Math.trunc((consumableFlat[t] ?? 0) * tm(t)), own)
    const others = [...(touched.get(t) ?? [])].filter((s) => s !== CONSUMABLES)
    return [
      { label: others.length ? joinList(others) : 'Talents', value: own - consumed },
      { label: CONSUMABLES, value: consumed },
    ]
  }
  /** A bonus's parts, by source. */
  const bonusOf = (k: BonusKey) => bonusParts[k] ?? []

  const bonus: StatTotals['bonus'] = {}
  const other: StatTotals['other'] = { ...gearOther }
  const fromConsumables: StatTotals['fromConsumables'] = {}
  for (const [t, v] of Object.entries(flat) as [string, number][]) {
    if ((PRIMARY as readonly string[]).includes(t) || ['health', 'mana', 'armor', 'manaRegenCasting'].includes(t)) continue
    if (t.endsWith('Resistance') && !t.endsWith('Rating')) {
      const r = t.slice(0, -'Resistance'.length) as Resistance
      resistances[r] = (resistances[r] ?? 0) + v
    } else if (BONUS_KEYS.has(t)) bonus[t as BonusKey] = v
    else {
      other[t as StatKey] = (other[t as StatKey] ?? 0) + v
      if (consumableFlat[t]) fromConsumables[t as StatKey] = consumableFlat[t]
    }
  }

  // Primary stats, then those that take a share of another, in the server's order.
  // The race's stats with the class's adjustment for it; the server stops the sum at zero.
  const raceStat = (k: keyof PrimaryStats) => (race?.stats[k] ?? 0) + ((race && cls?.raceStats?.[race.id]?.[k]) ?? 0)
  const create = (k: keyof PrimaryStats) => Math.max(0, (cls?.base[k] ?? 0) + raceStat(k))
  const statValue = (k: keyof PrimaryStats, additional: number) =>
    Math.trunc(((create(k) + gearPrimary[k]) * bm(k) + fl(k) + additional) * tm(k))
  const primary = Object.fromEntries(PRIMARY.map((k) => [k, statValue(k, 0)])) as PrimaryStats
  const fromOthers: PrimaryStats = { strength: 0, agility: 0, stamina: 0, intellect: 0, spirit: 0 }
  /** Sources worked out from the totals (armor, attack power...), set as each is reached. */
  const derived: Partial<Record<Source, number>> = {}
  const source = (s: Source) =>
    s === 'intellectMana' ? intellectMana(primary.intellect) : (PRIMARY as readonly string[]).includes(s) ? primary[s as keyof PrimaryStats] : (derived[s] ?? 0)
  const share = (e: TalentEffect) => (source(e.from!) * e.value) / 100
  // Hellfire Resolve's Strength from block rating (AscensionXoroth.cpp) reads the rating from gear
  // and talents' points, which no stat adds to.
  derived.blockRating = other.blockRating ?? 0
  const statShares = fromStat.filter(
    (e) => (PRIMARY as readonly string[]).includes(e.target) && (isPrimarySource(e.from) || e.from === 'blockRating'),
  )
  const added: PrimaryStats = { strength: 0, agility: 0, stamina: 0, intellect: 0, spirit: 0 }
  const giveStat = (k: keyof PrimaryStats, points: number) => {
    const before = primary[k]
    added[k] += points
    primary[k] = statValue(k, added[k])
    fromOthers[k] += primary[k] - before
  }
  for (const k of PRIMARY) {
    const mine = statShares.filter((e) => e.target === k && e.from !== k)
    if (mine.length) giveStat(k, mine.reduce((n, e) => n + share(e), 0))
  }
  /** Points of `target` from other stats, by source, for the tooltips. */
  const sharesOf = (target: string, round = (n: number) => n) =>
    fromStat.filter((e) => e.target === target).map((e) => ({ label: `From ${STAT_NAMES[e.from!]}`, value: round(share(e)), e }))
  const sumShares = (target: string, round?: (n: number) => number) => sharesOf(target, round).reduce((n, s) => n + s.value, 0)

  // Ratings from stats, then from other ratings: Dreadful's crit rating from dodge and parry rating
  // (AscensionCultist.cpp), which is in the spell crit rating Power of Yogg-Saron reads.
  const ratingShares = (from: (s: StatSource | undefined) => boolean) => {
    for (const e of fromStat) {
      if ((PRIMARY as readonly string[]).includes(e.target) || !e.target.endsWith('Rating') || !from(e.from)) continue
      const k = e.target as StatKey
      other[k] = (other[k] ?? 0) + Math.trunc(share(e))
    }
  }
  ratingShares(isPrimarySource)
  // Dark Soul gives Stamina from armor penetration rating, Strength's included (Behemoth), before
  // Spectre Strength raises that rating by a percentage of itself, in whole points
  // (AscensionReaperDarkSoul.cpp, Player::UpdateRating).
  const armorPen = other.armorPenetrationRating ?? 0
  derived.armorPenetrationRating = armorPen
  for (const e of fromStat as (Omit<TalentEffect, 'from'> & { from?: Source })[]) {
    if (e.from === 'armorPenetrationRating' && (PRIMARY as readonly string[]).includes(e.target)) {
      giveStat(e.target as keyof PrimaryStats, (armorPen * e.value) / 100)
    }
  }
  if (armorPen) {
    const percent = Math.round((tm('armorPenetrationRating') - 1) * 100)
    other.armorPenetrationRating = armorPen + Math.trunc((armorPen * percent) / 100)
  }
  derived.dodgeParryRating = (other.dodgeRating ?? 0) + (other.parryRating ?? 0)
  ratingShares((s) => s === 'dodgeParryRating')
  derived.critSpellRating = (other.critRating ?? 0) + (other.critSpellRating ?? 0)

  const { strength: str, agility: agi, stamina: sta, intellect: int, spirit: spi } = primary
  const parts: StatTotals['parts'] = {}
  for (const k of PRIMARY) {
    const ownTalents = statValue(k, 0) - create(k) - gearPrimary[k]
    parts[k] = partList([
      { label: 'Base', value: cls?.base[k] ?? 0 },
      { label: 'Race', value: create(k) - (cls?.base[k] ?? 0) },
      { label: 'Gear', value: gearPrimary[k] },
      ...ownParts(k, ownTalents),
      { label: 'From other stats', value: fromOthers[k] },
    ])
  }

  // Health and mana.
  let health = 0
  if (cls) {
    const shares = sumShares('health')
    const before = (cls.base.health + gearHealth) * bm('health') + fl('health') + staminaHealth(sta) + shares
    health = Math.trunc(before * tm('health'))
    parts.health = partList([
      { label: 'Base', value: cls.base.health },
      { label: 'Gear', value: gearHealth },
      { label: 'Stamina', value: staminaHealth(sta) },
      ...sharesOf('health'),
      ...ownParts('health', health - (cls.base.health + gearHealth + staminaHealth(sta) + shares)),
    ])
  }
  let mana = 0
  if (cls && cls.base.mana > 0) {
    const shares = sumShares('mana')
    const before = (cls.base.mana + gearMana) * bm('mana') + fl('mana') + intellectMana(int) + shares
    mana = Math.trunc(before * tm('mana'))
    parts.mana = partList([
      { label: 'Base', value: cls.base.mana },
      { label: 'Gear', value: gearMana },
      { label: 'Intellect', value: intellectMana(int) },
      ...sharesOf('mana'),
      ...ownParts('mana', mana - (cls.base.mana + gearMana + intellectMana(int) + shares)),
    ])
  }

  // Armor.
  const armorShares = sumShares('armor')
  const armor = Math.trunc((gearArmor * bm('armor') + agi * 2 + fl('armor') + armorShares) * tm('armor'))
  parts.armor = partList([
    { label: 'Gear', value: gearArmor },
    { label: 'Agility', value: agi * 2 },
    ...sharesOf('armor'),
    ...ownParts('armor', armor - (gearArmor + agi * 2 + armorShares)),
  ])
  derived.armor = armor

  // Attack power. Body Builder only counts while Strength is below unbuffed Agility.
  const unbuffedAgility = create('agility') + gearPrimary.agility
  // Attack power from armor or spell crit rating comes in whole points (StatSystem.cpp, AscensionCultist.cpp).
  const apShares = sharesOf('attackPower')
    .filter(({ e }) => e.special !== 'bodyBuilder' || str < unbuffedAgility)
    .map((s) => (isPrimarySource(s.e.from) ? s : { ...s, value: Math.trunc(s.value) }))
  const melee = cls ? meleeFormula(cls) : undefined
  const meleeBase = melee ? level * melee.level + str * melee.str + agi * melee.agi + melee.flat : 0
  const apTalents = fl('attackPower')
  const apMods = (gearOther.attackPower ?? 0) + apTalents + apShares.reduce((n, s) => n + s.value, 0)
  const apBefore = meleeBase + apMods
  // The server sends the base and the bonus in whole points and the multiplier apart; the client
  // multiplies them and rounds to the nearest point (checked in game with Boon of the Bear).
  const attackPowerExact = cls ? Math.max(0, (Math.trunc(meleeBase) + Math.trunc(apMods)) * tm('attackPower')) : 0
  const attackPower = Math.round(attackPowerExact)
  // Spell power from attack power reads the server's figure, before the client rounds it.
  derived.attackPower = attackPowerExact
  if (melee) {
    parts.attackPower = partList([
      { label: 'Base', value: level * melee.level + melee.flat },
      { label: 'Strength', value: str * melee.str },
      { label: 'Agility', value: agi * melee.agi },
      { label: 'Gear', value: gearOther.attackPower ?? 0 },
      ...apShares,
      ...ownParts('attackPower', attackPower - (apBefore - apTalents)),
    ])
  }
  const ranged = cls ? rangedFormula(cls) : undefined
  const rangedBase = ranged ? level * ranged.level + agi * ranged.agi + ranged.flat : 0
  const rapGear = (gearOther.attackPower ?? 0) + (gearOther.rangedAttackPower ?? 0)
  const rapShares = sharesOf('rangedAttackPower')
  const rangedAttackPower = cls
    ? Math.max(0, Math.trunc(rangedBase + rapGear + fl('rangedAttackPower') + rapShares.reduce((n, s) => n + s.value, 0)))
    : 0
  if (ranged) {
    parts.rangedAttackPower = partList([
      { label: 'Base', value: level * ranged.level + ranged.flat },
      { label: 'Agility', value: agi * ranged.agi },
      { label: 'Gear', value: rapGear },
      ...rapShares,
      ...ownParts('rangedAttackPower', fl('rangedAttackPower')),
    ])
  }

  // Spell power: each share of a stat is counted in whole points.
  const spGear = (gearOther.spellPower ?? 0) + (gearOther.spellDamage ?? 0)
  const spShares = sharesOf('spellPower', Math.trunc)
  const spellPower = spGear + fl('spellPower') + spShares.reduce((n, s) => n + s.value, 0)
  parts.spellPower = partList([{ label: 'Gear', value: spGear }, ...spShares, ...ownParts('spellPower', fl('spellPower'))])

  // Spell power and crit for some schools only, a share of a stat in whole points as above.
  const schools: StatTotals['schools'] = {}
  for (const { e, source: from } of schoolEffects) {
    if ((e.target !== 'spellPower' && e.target !== 'critSpell') || e.percent) continue
    const part = e.from ? { label: `From ${STAT_NAMES[e.from]}`, value: Math.trunc(share(e)) } : { label: from, value: e.value }
    for (const [bit, school] of SCHOOL_BITS) {
      if (!(e.schools! & bit)) continue
      const bonus = (schools[school] ??= {})
      bonus[e.target] = partList([...(bonus[e.target] ?? []), part])
    }
  }

  // Bonus healing: spell power heals too, and some gear adds healing alone ("+8 healing").
  const healGear = gearOther.spellHealing ?? 0
  const spellHealing = spellPower + healGear + fl('spellHealing')
  parts.spellHealing = partList([
    { label: 'Spell Power', value: spellPower },
    { label: 'Gear', value: healGear },
    ...ownParts('spellHealing', fl('spellHealing')),
  ])

  // Block value: the shield's, gear's and talents', plus half of Strength above 20. None for
  // classes that can't block: every CoAC class has the Block spell, but only those that can wear
  // shields ever block (Unit::GetUnitBlockChance needs one equipped).
  const canBlock = classBlocks(cls)
  const bvFlat = gearBlock + (other.blockValue ?? 0)
  const blockValue = canBlock ? Math.trunc(Math.max(0, bvFlat + str * 0.5 - 10) * tm('blockValue')) : 0
  if (canBlock) parts.blockValue = partList([
    { label: 'Shield', value: gearBlock },
    { label: 'Gear', value: gearOther.blockValue ?? 0 },
    { label: 'Strength', value: str * 0.5 - 10 },
    ...ownParts('blockValue', blockValue - (bvFlat + str * 0.5 - 10) + fl('blockValue')),
  ])

  // Ratings as percentages.
  const ratingPct = (kind: keyof NonNullable<ClassInfo['ratings']>, keys: StatKey[]) => {
    const per = cls?.ratings?.[kind]
    return per ? keys.reduce((n, k) => n + (other[k] ?? 0), 0) / per : 0
  }

  // Crit.
  const curve = cls?.crit?.melee
  let critMelee: number | undefined
  let critRanged: number | undefined
  if (curve) {
    const common = [
      { label: 'Base', value: curve.base },
      { label: 'Agility', value: agi * curve.perPoint },
    ]
    const meleeRating = ratingPct('critMelee', ['critRating', 'critMeleeRating'])
    const rangedRating = ratingPct('critRanged', ['critRating', 'critRangedRating'])
    parts.critMelee = partList([...common, { label: 'Crit rating', value: meleeRating }, ...bonusOf('critMelee')])
    parts.critRanged = partList([...common, { label: 'Crit rating', value: rangedRating }, ...bonusOf('critRanged')])
    critMelee = curve.base + agi * curve.perPoint + meleeRating + (bonus.critMelee ?? 0)
    critRanged = curve.base + agi * curve.perPoint + rangedRating + (bonus.critRanged ?? 0)
  }

  // Avoidance. Defense skill from talents isn't diminished; from rating it is, in whole points.
  const defenseTalents = bonus.defense ?? 0
  const defensePer = cls?.ratings?.defense
  const defenseFromRating = defensePer ? Math.trunc((other.defenseRating ?? 0) / defensePer) : 0
  const dodgeCurve = cls && DODGE[cls.fallback ?? cls.id]
  const sheet: NonNullable<StatTotals['sheet']> = {}
  let dodge: number | undefined
  if (cls && dodgeCurve && curve) {
    const perPoint = (curve.perPoint * dodgeCurve.ratio) / 1.15
    const baseAgility = create('agility') * bm('agility')
    const fixed = [
      { label: 'Base', value: dodgeCurve.base * 100 },
      { label: 'Agility', value: baseAgility * perPoint },
      ...bonusOf('dodge'),
      { label: label('defense'), value: defenseTalents * 0.04 },
    ]
    const dim = [
      { label: 'Agility', value: (agi - baseAgility) * perPoint },
      { label: 'Dodge rating', value: ratingPct('dodge', ['dodgeRating']) },
      { label: 'Defense rating', value: defenseFromRating * 0.04 },
    ]
    const raw = dim.reduce((n, p) => n + p.value, 0)
    const scale = raw ? diminish(raw, dodgeCurve.cap, dodgeCurve.k) / raw : 0
    const shown = [...fixed, ...dim.map((p) => ({ ...p, value: p.value * scale }))]
    dodge = shown.reduce((n, p) => n + p.value, 0)
    if (scale !== 1 && raw) sheet.dodge = [...fixed, ...dim].reduce((n, p) => n + p.value, 0)
    parts.dodge = partList(shown)
  }
  let parry: number | undefined
  if (cls?.proficiency?.canParry) {
    const pc = parryClass(cls)
    const cap = PARRY_CAP[pc]
    const k = DODGE[pc]?.k
    const fixed = [
      { label: 'Base', value: 5 },
      ...bonusOf('parry'),
      { label: label('defense'), value: defenseTalents * 0.04 },
    ]
    const dim = [
      { label: 'Parry rating', value: ratingPct('parry', ['parryRating']) },
      { label: 'Defense rating', value: defenseFromRating * 0.04 },
    ]
    const raw = dim.reduce((n, p) => n + p.value, 0)
    const scale = raw && cap && k ? diminish(raw, cap, k) / raw : 1
    const shown = [...fixed, ...dim.map((p) => ({ ...p, value: p.value * scale }))]
    parry = shown.reduce((n, p) => n + p.value, 0)
    if (scale !== 1 && raw) sheet.parry = [...fixed, ...dim].reduce((n, p) => n + p.value, 0)
    parts.parry = partList(shown)
  }
  let block: number | undefined
  if (cls && classBlocks(cls)) {
    const shown = [
      { label: 'Base', value: 5 },
      { label: 'Defense', value: (defenseFromRating + defenseTalents) * 0.04 },
      { label: 'Block rating', value: ratingPct('block', ['blockRating']) },
      ...bonusOf('block'),
    ]
    block = shown.reduce((n, p) => n + p.value, 0)
    parts.block = partList(shown)
  }

  // Mana regeneration, per second: Spirit's (scaled by Intellect), and mana per 5 sec.
  let manaRegen: StatTotals['manaRegen']
  let spiritRegen = 0
  if (cls && cls.base.mana > 0 && cls.regen !== undefined) {
    spiritRegen = Math.sqrt(Math.max(int, 0)) * spi * cls.regen * tm('manaRegen')
    const mp5Shares = sharesOf('manaRegen').map((s) => ({ ...s, value: s.value / 5 }))
    const mp5 = (other.manaRegen ?? 0) / 5 + mp5Shares.reduce((n, s) => n + s.value, 0)
    const casting = Math.min(fl('manaRegenCasting'), 100) / 100
    manaRegen = { notCasting: (mp5 + spiritRegen) * 5, casting: (mp5 + spiritRegen * casting) * 5 }
    parts.manaRegen = partList([
      { label: 'Spirit', value: spiritRegen * 5 },
      { label: 'Gear', value: gearOther.manaRegen ?? 0 },
      ...mp5Shares.map((s) => ({ ...s, value: s.value * 5 })),
      ...ownParts('manaRegen', fl('manaRegen')),
    ])
  }

  // What each primary stat gives.
  const gives: StatTotals['gives'] = {}
  const giveShares = (s: StatSource) =>
    fromStat
      .filter((e) => (e.from === s || (s === 'intellect' && e.from === 'intellectMana')) && e.target !== s)
      .filter((e) => e.special !== 'bodyBuilder' || str < unbuffedAgility)
      .map((e) => ({ label: TARGET_NAMES[e.target] ?? e.target, value: share(e) }))
  if (cls) {
    const apMult = tm('attackPower')
    gives.strength = partList([
      melee && { label: 'Attack Power', value: str * melee.str * apMult },
      classBlocks(cls) && { label: 'Block Value', value: str * 0.5 * tm('blockValue') },
      ...giveShares('strength'),
    ])
    const dodgeFromAgility =
      dodge !== undefined && dodgeCurve && curve
        ? (() => {
            const perPoint = (curve.perPoint * dodgeCurve.ratio) / 1.15
            const baseAgility = create('agility') * bm('agility')
            const others = ratingPct('dodge', ['dodgeRating']) + defenseFromRating * 0.04
            const bonusPart = diminish((agi - baseAgility) * perPoint + others, dodgeCurve.cap, dodgeCurve.k) - diminish(others, dodgeCurve.cap, dodgeCurve.k)
            return baseAgility * perPoint + bonusPart
          })()
        : 0
    gives.agility = partList([
      melee && { label: 'Attack Power', value: agi * melee.agi * apMult },
      ranged && { label: 'Ranged Attack Power', value: agi * ranged.agi },
      curve && { label: 'Crit chance', value: agi * curve.perPoint, percent: true },
      { label: 'Dodge chance', value: dodgeFromAgility, percent: true },
      { label: 'Armor', value: agi * 2 * tm('armor') },
      ...giveShares('agility'),
    ])
    gives.stamina = partList([{ label: 'Health', value: staminaHealth(sta) * tm('health') }, ...giveShares('stamina')])
    gives.intellect = partList([
      mana > 0 && { label: 'Mana', value: intellectMana(int) * tm('mana') },
      cls.crit?.spell && { label: 'Spell crit chance', value: int * cls.crit.spell.perPoint, percent: true },
      ...giveShares('intellect'),
    ])
    gives.spirit = partList([mana > 0 && { label: 'Mana per 5 sec', value: spiritRegen * 5 }, ...giveShares('spirit')])
  }

  // Known only with the client's data; without it, parry and block fall back to rating alone.
  const cannot: NonNullable<StatTotals['cannot']> = {}
  if (cls?.proficiency?.canParry === false) cannot.parry = true
  if (cls?.proficiency?.canBlock !== undefined && !classBlocks(cls)) cannot.block = true
  const weaponDps = Math.max(0, ...gear.filter((i) => i.class === 2 && !RANGED_TYPES.has(i.inventoryType)).map(dps))
  const heldDps = (i: Item | undefined) => (i?.class === 2 ? dps(i) : 0)
  return {
    primary,
    health,
    mana,
    armor,
    resistances,
    other,
    fromConsumables,
    bonus,
    bonusParts,
    unheld,
    weaponDps,
    mainHandDps: heldDps(wielded.mainHand),
    offHandDps: heldDps(wielded.offHand),
    rangedDps: heldDps(wielded.ranged),
    attackPower,
    rangedAttackPower,
    spellPower,
    spellHealing,
    blockValue,
    ...(critMelee !== undefined && { critMelee }),
    ...(critRanged !== undefined && { critRanged }),
    ...(dodge !== undefined && { dodge }),
    ...(parry !== undefined && { parry }),
    ...(block !== undefined && { block }),
    ...(Object.keys(sheet).length && { sheet }),
    ...(manaRegen && { manaRegen }),
    ...(cannot.parry || cannot.block ? { cannot } : {}),
    parts,
    gives,
    schools,
  }
}

/** How "what a stat gives" names a target. */
const TARGET_NAMES: Partial<Record<string, string>> = {
  strength: 'Strength',
  agility: 'Agility',
  stamina: 'Stamina',
  intellect: 'Intellect',
  spirit: 'Spirit',
  health: 'Health',
  mana: 'Mana',
  armor: 'Armor',
  attackPower: 'Attack Power',
  rangedAttackPower: 'Ranged Attack Power',
  spellPower: 'Spell Power',
  manaRegen: 'Mana per 5 sec',
  critRating: 'Crit rating',
  hitRating: 'Hit rating',
  hasteRating: 'Haste rating',
  dodgeRating: 'Dodge rating',
  parryRating: 'Parry rating',
  blockRating: 'Block rating',
  defenseRating: 'Defense rating',
  expertiseRating: 'Expertise rating',
  armorPenetrationRating: 'Armor penetration rating',
}
