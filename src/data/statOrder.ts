/**
 * The order stats are shown in everywhere (tooltips, list rows, random rolls), following the
 * in-game tooltip: core stats, then resistances, then the green "Equip:" stats.
 */
import { RESISTANCES, type Resistance, type StatKey } from '../../coac-spellbook/schema/schema.ts'

/** Core stats, shown as plain white "+N Stat" lines. */
export const CORE_STATS: StatKey[] = ['strength', 'agility', 'stamina', 'intellect', 'spirit', 'health', 'mana']

/** Green stats, grouped defence, melee and ranged, spell, then regen, PvP and CoAC's own. */
export const GREEN_STATS: StatKey[] = [
  'defenseRating',
  'dodgeRating',
  'parryRating',
  'blockRating',
  'blockValue',
  'hitRating',
  'hitMeleeRating',
  'hitRangedRating',
  'hitSpellRating',
  'critRating',
  'critMeleeRating',
  'critRangedRating',
  'critSpellRating',
  'hasteRating',
  'hasteMeleeRating',
  'hasteRangedRating',
  'hasteSpellRating',
  'expertiseRating',
  'armorPenetrationRating',
  'attackPower',
  'rangedAttackPower',
  'feralAttackPower',
  'spellPower',
  'spellDamage',
  'spellHealing',
  'spellPenetration',
  'manaRegen',
  'healthRegen',
  'hitTakenRating',
  'hitTakenMeleeRating',
  'hitTakenRangedRating',
  'hitTakenSpellRating',
  'critTakenRating',
  'critTakenMeleeRating',
  'critTakenRangedRating',
  'critTakenSpellRating',
  'resilienceRating',
  'pvePower',
  'pvpPower',
]

const RANK = new Map<StatKey, number>([...CORE_STATS, ...GREEN_STATS].map((k, i) => [k, i]))

/** Sorts stat entries into display order. Unknown stats go last, in their original order. */
export function sortStats<T>(entries: [StatKey, T][]): [StatKey, T][] {
  return [...entries].sort((a, b) => (RANK.get(a[0]) ?? 999) - (RANK.get(b[0]) ?? 999))
}

export function isCoreStat(stat: StatKey): boolean {
  return CORE_STATS.includes(stat)
}

/** One displayable line: a stat or a resistance, in display order. */
export type StatLine = { kind: 'core' | 'green'; stat: StatKey; value: number } | { kind: 'resistance'; school: Resistance; value: number }

/** Core stats, then resistances, then green stats: the order every stat display uses. */
export function statLines(
  stats: Partial<Record<StatKey, number>>,
  resistances: Partial<Record<Resistance, number>> = {},
): StatLine[] {
  const sorted = sortStats(Object.entries(stats) as [StatKey, number][]).filter(([, v]) => v)
  return [
    ...sorted.filter(([k]) => isCoreStat(k)).map(([stat, value]) => ({ kind: 'core' as const, stat, value })),
    ...RESISTANCES.filter((r) => resistances[r]).map((school) => ({
      kind: 'resistance' as const,
      school,
      value: resistances[school]!,
    })),
    ...sorted.filter(([k]) => !isCoreStat(k)).map(([stat, value]) => ({ kind: 'green' as const, stat, value })),
  ]
}
