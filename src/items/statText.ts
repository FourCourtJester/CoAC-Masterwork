import { STAT_LABELS, type StatKey } from '../data/schema.ts'

/** Stats the tooltip shows as plain "+N Stat" lines; everything else is an "Equip:" line. */
export const PRIMARY_STATS: StatKey[] = ['strength', 'agility', 'stamina', 'intellect', 'spirit', 'health', 'mana']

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
