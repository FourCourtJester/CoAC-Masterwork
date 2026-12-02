/**
 * The stats the planner shows, in the panels of the stats view, and how each one is read from the
 * character's totals and from an item. Each has a stable id: the key of its weight in saved
 * characters and share links.
 */
import { type Item, RESISTANCES, type Resistance, type StatKey } from '../data/schema.ts'
import type { StatTotals } from './build.ts'

export interface StatLine {
  id: string
  label: string
  /** The character's total. */
  total: (t: StatTotals) => number
  /** What one item gives. */
  item: (i: Item) => number
}

export interface StatGroupDef {
  title: string
  lines: StatLine[]
}

/** A stat summed from item stats: a general rating plus its melee, ranged and spell forms. */
function fromKeys(id: string, label: string, keys: StatKey[]): StatLine {
  return {
    id,
    label,
    total: (t) => keys.reduce((n, k) => n + (t.other[k] ?? 0), 0),
    item: (i) => keys.reduce((n, k) => n + (i.stats[k] ?? 0), 0),
  }
}

const PRIMARY = ['strength', 'agility', 'stamina', 'intellect', 'spirit'] as const

function primary(k: (typeof PRIMARY)[number]): StatLine {
  return { id: k, label: k[0]!.toUpperCase() + k.slice(1), total: (t) => t.primary[k], item: (i) => i.stats[k] ?? 0 }
}

function resistance(r: Resistance): StatLine {
  return {
    id: `${r}Resistance`,
    label: r[0]!.toUpperCase() + r.slice(1),
    total: (t) => t.resistances[r] ?? 0,
    item: (i) => i.resistances?.[r] ?? 0,
  }
}

/** The mana line; the stats view shows the class's power type in its place when it has no mana. */
export const MANA_LINE: StatLine = { id: 'mana', label: 'Mana', total: (t) => t.mana, item: (i) => i.stats.mana ?? 0 }

/** The stats view's panels, in order: three rows of three. */
export const STAT_GROUPS: StatGroupDef[] = [
  {
    title: 'General',
    lines: [
      { id: 'health', label: 'Health', total: (t) => t.health, item: (i) => i.stats.health ?? 0 },
      MANA_LINE,
      { id: 'armor', label: 'Armor', total: (t) => t.armor, item: (i) => i.armor ?? 0 },
    ],
  },
  {
    title: 'Physical',
    lines: [
      fromKeys('attackPower', 'Attack Power', ['attackPower']),
      fromKeys('rangedAttackPower', 'Ranged Attack Power', ['rangedAttackPower']),
      fromKeys('expertise', 'Expertise', ['expertiseRating']),
      fromKeys('armorPenetration', 'Armor Penetration', ['armorPenetrationRating']),
    ],
  },
  {
    title: 'Ratings',
    lines: [
      fromKeys('hit', 'Hit', ['hitRating', 'hitMeleeRating', 'hitRangedRating', 'hitSpellRating']),
      fromKeys('crit', 'Crit', ['critRating', 'critMeleeRating', 'critRangedRating', 'critSpellRating']),
      fromKeys('haste', 'Haste', ['hasteRating', 'hasteMeleeRating', 'hasteRangedRating', 'hasteSpellRating']),
    ],
  },
  {
    title: 'Spell',
    lines: [
      fromKeys('spellPower', 'Spell Power', ['spellPower', 'spellDamage']),
      fromKeys('spellPenetration', 'Spell Penetration', ['spellPenetration']),
      fromKeys('manaRegen', 'Mana per 5 sec', ['manaRegen']),
    ],
  },
  {
    title: 'PvE',
    lines: [fromKeys('pvePower', 'PvE Power', ['pvePower']), fromKeys('healthRegen', 'Health per 5 sec', ['healthRegen'])],
  },
  {
    title: 'PvP',
    lines: [fromKeys('pvpPower', 'PvP Power', ['pvpPower']), fromKeys('resilience', 'Resilience', ['resilienceRating'])],
  },
  { title: 'Attributes', lines: PRIMARY.map(primary) },
  {
    title: 'Defense',
    lines: [
      fromKeys('defense', 'Defense', ['defenseRating']),
      fromKeys('dodge', 'Dodge', ['dodgeRating']),
      fromKeys('parry', 'Parry', ['parryRating']),
      fromKeys('block', 'Block', ['blockRating']),
      fromKeys('blockValue', 'Block Value', ['blockValue']),
    ],
  },
  { title: 'Resistances', lines: RESISTANCES.map(resistance) },
]

const ALL_LINES = STAT_GROUPS.flatMap((g) => g.lines)
export const STAT_LINE_IDS = new Set(ALL_LINES.map((l) => l.id))

/** A weight per stat line id; a stat without one counts for nothing. */
export type Weights = Record<string, number>

export function hasWeights(weights: Weights | undefined): boolean {
  return !!weights && Object.values(weights).some((w) => w !== 0)
}

/** An item's score: each of its stats times that stat's weight, summed. */
export function itemScore(item: Item, weights: Weights): number {
  let score = 0
  for (const line of ALL_LINES) {
    const w = weights[line.id]
    if (w) score += w * line.item(item)
  }
  return score
}

/** Keeps only known stats with a finite, non-zero weight. */
export function cleanWeights(raw: unknown): Weights | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: Weights = {}
  for (const [k, v] of Object.entries(raw)) {
    if (STAT_LINE_IDS.has(k) && typeof v === 'number' && Number.isFinite(v) && v !== 0) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

/** Weights in a share link: `hit:1.5,crit:0.8`. */
export function serializeWeights(weights: Weights): string {
  return Object.entries(weights)
    .filter(([, v]) => v !== 0)
    .map(([k, v]) => `${k}:${v}`)
    .join(',')
}

export function parseWeights(text: string | null): Weights | undefined {
  if (!text) return undefined
  const raw: Record<string, number> = {}
  for (const part of text.split(',')) {
    const [k, v] = part.split(':')
    if (k && v !== undefined) raw[k] = Number(v)
  }
  return cleanWeights(raw)
}
