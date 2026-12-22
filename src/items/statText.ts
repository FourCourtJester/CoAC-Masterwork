import { type Item, RESISTANCES, STAT_LABELS, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import { type StatLine, statLines } from '../data/statOrder.ts'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "+23 Strength", "+18 Fire Resistance", "+12 Hit Rating". */
export function statLineText(line: StatLine): string {
  const sign = line.value > 0 ? '+' : ''
  if (line.kind === 'resistance') return `${sign}${line.value} ${capitalize(line.school)} Resistance`
  return `${sign}${line.value} ${STAT_LABELS[line.stat]}`
}

/** An item's stats in display order, short: "15 Agi · 13 Sta · 10 Hit". */
export function itemStatsShort(item: { stats: Item['stats']; resistances?: Item['resistances'] }): string {
  const lines = statLines(item.stats, item.resistances)
  // The same resistance to every school is one line: "25 All Res".
  const res = lines.filter((l) => l.kind === 'resistance')
  const all = res.length === RESISTANCES.length && res.every((l) => l.value === res[0]!.value)
  return lines
    .flatMap((l) => (!all || l.kind !== 'resistance' ? [statLineShort(l)] : l === res[0] ? [`${l.value} All Res`] : []))
    .join(' · ')
}

/** Stats that vary, short: "11–12 Str · 14–15 Frost Res", from each stat's highest and lowest value. */
export function statRangeShort(
  high: Item['stats'],
  low: Item['stats'] | undefined,
  highResistances?: Item['resistances'],
  lowResistances?: Item['resistances'],
): string {
  return statLines(high, highResistances)
    .map((line) => {
      const text = statLineShort(line)
      const from = line.kind === 'resistance' ? lowResistances?.[line.school] : low?.[line.stat]
      return from !== undefined && from !== line.value ? `${from}–${text}` : text
    })
    .join(' · ')
}

/** "23 Str", "18 Fire Res", "12 Hit": for compact summaries. */
export function statLineShort(line: StatLine): string {
  if (line.kind === 'resistance') return `${line.value} ${capitalize(line.school)} Res`
  return `${line.value} ${STAT_SHORT[line.stat] ?? STAT_LABELS[line.stat]}`
}


const EQUIP_TEXT: Partial<Record<StatKey, (n: number) => string>> = {
  hitRating: (n) => `Improves hit rating by ${n}.`,
  critRating: (n) => `Improves critical strike rating by ${n}.`,
  hasteRating: (n) => `Improves haste rating by ${n}.`,
  expertiseRating: (n) => `Increases your expertise rating by ${n}.`,
  attackPower: (n) => `Increases attack power by ${n}.`,
  rangedAttackPower: (n) => `Increases ranged attack power by ${n}.`,
  feralAttackPower: (n) => `Increases attack power by ${n} in Cat, Bear, Dire Bear, and Moonkin forms only.`,
  spellPower: (n) => `Increases spell power by ${n}.`,
  spellHealing: (n) => `Increases healing done by spells and effects by up to ${n}.`,
  spellDamage: (n) => `Increases damage done by magical spells and effects by up to ${n}.`,
  manaRegen: (n) => `Restores ${n} mana per 5 sec.`,
  healthRegen: (n) => `Restores ${n} health per 5 sec.`,
  defenseRating: (n) => `Increases defense rating by ${n}.`,
  dodgeRating: (n) => `Increases your dodge rating by ${n}.`,
  parryRating: (n) => `Increases your parry rating by ${n}.`,
  blockRating: (n) => `Increases your shield block rating by ${n}.`,
  blockValue: (n) => `Increases the block value of your shield by ${n}.`,
  spellPenetration: (n) => `Increases spell penetration by ${n}.`,
  armorPenetrationRating: (n) => `Increases armor penetration rating by ${n}.`,
  resilienceRating: (n) => `Improves your resilience rating by ${n}.`,
  pvePower: (n) => `Increases PvE Power by ${n}.`,
  pvpPower: (n) => `Increases PvP Power by ${n}.`,
}

export function equipText(stat: StatKey, value: number): string {
  return EQUIP_TEXT[stat]?.(value) ?? `Increases ${STAT_LABELS[stat].toLowerCase()} by ${value}.`
}

/** Short labels for compact stat summaries in the item list. */
export const STAT_SHORT: Partial<Record<StatKey, string>> = {
  strength: 'Str',
  agility: 'Agi',
  stamina: 'Sta',
  intellect: 'Int',
  spirit: 'Spi',
  hitRating: 'Hit',
  critRating: 'Crit',
  hasteRating: 'Haste',
  expertiseRating: 'Exp',
  attackPower: 'AP',
  rangedAttackPower: 'RAP',
  spellPower: 'SP',
  spellHealing: 'Heal',
  spellDamage: 'SpDmg',
  manaRegen: 'MP5',
  healthRegen: 'HP5',
  defenseRating: 'Def',
  dodgeRating: 'Dodge',
  parryRating: 'Parry',
  blockRating: 'Block',
  blockValue: 'BlockV',
  spellPenetration: 'SpPen',
  armorPenetrationRating: 'ArPen',
  resilienceRating: 'Resil',
  pvePower: 'PvE',
  pvpPower: 'PvP',
}
