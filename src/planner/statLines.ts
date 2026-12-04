/**
 * The stats the planner shows, in the panels of the stats view, and how each one is read from the
 * character's totals and from an item. Each has a stable id: the key of its weight in saved
 * characters and share links.
 */
import { type CritCurve, type Item, RESISTANCES, type RatingKind, type Resistance, type StatKey } from '../data/schema.ts'
import { dps } from '../browser/query.ts'
import { WEAPON_SUBCLASSES } from '../data/labels.ts'
import { type BonusKey, joinList, type Part, type PartKey, type StatTotals } from './totals.ts'
import { type RichTip, richTipText } from '../ui/richTip.ts'

export interface StatLine {
  id: string
  label: string
  /** The character's total. */
  total: (t: StatTotals) => number
  /** What one item gives. */
  item: (i: Item) => number
  /** Decimals to show (weapon DPS); whole numbers otherwise. */
  decimals?: number
  /**
   * What the total comes to: a percentage, or progress toward a cap. The stats view shows it in
   * place of the total, which moves to its tooltip.
   */
  detail?: (t: StatTotals, ctx: RatingContext) => StatDetail | undefined
  /** How the tooltip names the total ("Hit rating" by default). */
  amountLabel?: string
  /**
   * Worked out from other stats (spell crit from intellect and crit rating): the detail is the
   * value, and it has no weight of its own, since the stats behind it carry theirs.
   */
  derived?: true
}

/** What converting ratings needs: the class's rating conversions, and whether the spec casts. */
export interface RatingContext {
  ratings?: Partial<Record<RatingKind, number>>
  /** The class's crit chance from agility and intellect. */
  crit?: { melee?: CritCurve; spell?: CritCurve }
  /** The class can dual wield: its auto attacks miss more while it does. */
  dualWield?: boolean
  /** The character's level, for tooltips that name it. */
  level?: number
  /** Intellect specs: hit, crit and haste show their spell figures. */
  caster: boolean
}

export interface StatDetail {
  text: string
  /** The explanation, shown on hover: a heading line, then the details, one per line. */
  title: string
  /** At or past the cap. */
  capped?: boolean
  /** Comes to nothing: dimmed like a zero. */
  zero?: boolean
  /** The title already names the rating, so the tooltip doesn't add a line for it. */
  namesRating?: boolean
  /** The tooltip laid out: heading, total and sources, then the game's text. The title is its plain form. */
  tip?: RichTip
}

/**
 * Caps at level 60 against a level 63 boss, from CoAC's combat rules (ClassicPlusCombat.h and
 * Unit.cpp): melee and ranged attacks miss 8% of the time and the first 1% of hit doesn't count;
 * spells hit a level 63 boss 83% of the time and a player 96%, and can reach 100%
 * (Unit::MagicSpellHitResult), so they need 17% and 4%; dual wielding adds 19% to auto attacks' miss chance, with both
 * hands (Unit::MeleeSpellMissChance), so they need 28%; a boss dodges 6.5%, and each expertise takes 0.25% off; a
 * boss crits 5.6% at 300 defense, 0.04% less per point above it. PvE and PvP Power stop at 495
 * points (AscensionPvpPowerPolicy.h), 0.05% damage each.
 */
export const CAPS = {
  hitMelee: 9,
  hitDualWield: 28,
  hitPlayer: 5,
  hitDualWieldPlayer: 24,
  hitSpell: 17,
  hitSpellPlayer: 4,
  expertise: 26,
  baseDefense: 300,
  defense: 440,
  power: 495,
  powerPercent: 0.05,
} as const

const pct = (n: number) => `${Number(n.toFixed(2))}%`
const num = (n: number) => String(Number(n.toFixed(1)))

/** Rating from the general item stat and one of its forms, as a percentage. */
function ratingPercent(t: StatTotals, ctx: RatingContext, kind: RatingKind, keys: StatKey[]): number | undefined {
  const per = ctx.ratings?.[kind]
  if (!per) return undefined
  return keys.reduce((n, k) => n + (t.other[k] ?? 0), 0) / per
}

/** How a racial's source is labelled. */
const RACIAL = ' (racial)'

/** A bonus's sources, a line each: "Talents: +2%", "Heroic Presence (racial): +1%". */
const sourceLines = (parts: Part[] | undefined, unit = '%') =>
  (parts ?? []).map((p) => `\n${p.label}: +${Number(p.value.toFixed(2))}${unit}`).join('')

/** "2% from talents and 1% from the Heroic Presence racial". */
function fromSources(parts: Part[] | undefined, format: (n: number) => string): string {
  const name = (label: string) =>
    label === 'Talents' ? 'talents' : label.endsWith(' (racial)') ? `the ${label.slice(0, -' (racial)'.length)} racial` : label
  return joinList((parts ?? []).map((p) => `${format(p.value)} from ${name(p.label)}`))
}

/** "a mace", "an axe or fist weapon": the weapons in a mask (bits 1 << subclass). */
function weaponNames(mask: number): string {
  const names = [...new Set(Object.entries(WEAPON_SUBCLASSES).filter(([sub]) => mask & (1 << Number(sub))).map(([, n]) => n.toLowerCase()))]
  const list = names.join(' or ')
  return `${/^[aeiou]/.test(list) ? 'an' : 'a'} ${list}`
}

/** Bonuses for `targets` waiting for a weapon: "Not counted: Sword Specialization (racial), +3 with a sword in the main hand". */
const unheldLines = (t: StatTotals, targets: BonusKey[], unit = '%') =>
  t.unheld
    .filter((u) => targets.includes(u.target))
    .map(
      (u) =>
        `\nNot counted: ${u.label}, +${Number(u.value.toFixed(2))}${unit} with ${weaponNames(u.weapons)} ` +
        (u.slot === 'ranged' ? 'in the ranged slot' : 'in the main hand'),
    )
    .join('')
/** "+2%", or "0%". */
const plus = (n: number) => (n ? `+${pct(n)}` : pct(0))

/** A rating with no cap: the percentage it adds, talents included. */
function plainPercent(kind: RatingKind, keys: StatKey[], what: string, bonus?: BonusKey) {
  return (t: StatTotals, ctx: RatingContext): StatDetail | undefined => {
    const rating = ratingPercent(t, ctx, kind, keys)
    const extra = bonus ? (t.bonus[bonus] ?? 0) : 0
    if (rating === undefined && !extra) return undefined
    const v = (rating ?? 0) + extra
    return {
      text: plus(v),
      title: `${what} from gear and talents: ${plus(v)}${bonus ? sourceLines(t.bonusParts[bonus]) : ''}${ctx.ratings?.[kind] ? `\n${ctx.ratings[kind]} rating = 1%` : ''}`,
      ...(v === 0 && { zero: true }),
    }
  }
}

/** Melee and ranged figures, or spell figures for casters. */
function physicalOrSpell(
  physical: { kind: RatingKind; keys: StatKey[]; bonus: BonusKey },
  spell: { kind: RatingKind; keys: StatKey[]; bonus: BonusKey },
  what: string,
) {
  return (t: StatTotals, ctx: RatingContext): StatDetail | undefined => {
    const meleeRating = ratingPercent(t, ctx, physical.kind, physical.keys)
    const castRating = ratingPercent(t, ctx, spell.kind, spell.keys)
    const meleeBonus = t.bonus[physical.bonus] ?? 0
    const castBonus = t.bonus[spell.bonus] ?? 0
    if ((meleeRating === undefined || castRating === undefined) && !meleeBonus && !castBonus) return undefined
    const melee = (meleeRating ?? 0) + meleeBonus
    const cast = (castRating ?? 0) + castBonus
    const shown = ctx.caster ? cast : melee
    return {
      text: plus(shown),
      title:
        `${what} from gear and talents: ${plus(shown)}\n` +
        `Melee and ranged: ${plus(melee)}${meleeBonus ? ` (${fromSources(t.bonusParts[physical.bonus], pct)})` : ''}\n` +
        `Spells: ${plus(cast)}${castBonus ? ` (${fromSources(t.bonusParts[spell.bonus], pct)})` : ''}`,
      ...(shown === 0 && { zero: true }),
    }
  }
}

/** A part of a total, signed: "Gear: +50", "Base: -10", "Agility: +4.2%". */
function partText(p: Part, percent = false): string {
  const v = percent || p.percent ? pct(Math.abs(p.value)) : fmtNumber(Math.abs(p.value))
  return `${p.label}: ${p.value < 0 ? '-' : '+'}${v}`
}
const fmtNumber = (n: number) => String(Number(n.toFixed(Number.isInteger(n) ? 0 : 1)))

/** The parts of a total, one per line; the first one unsigned when it's the base. */
function partLines(parts: Part[] | undefined, percent = false): string[] {
  return (parts ?? []).map((p, i) =>
    i === 0 && p.label === 'Base' && p.value > 0 ? `Base: ${percent ? pct(p.value) : fmtNumber(p.value)}` : partText(p, percent),
  )
}

/**
 * A total worked out from its parts (attack power from Strength, gear and talents): the total,
 * with where it comes from in the tooltip.
 */
function breakdown(key: PartKey, heading: string, value: (t: StatTotals) => number | undefined, percent = false) {
  return (t: StatTotals): StatDetail | undefined => {
    const v = value(t)
    if (v === undefined) return undefined
    const shown = percent ? pct(v) : fmtNumber(v)
    return {
      text: shown,
      title: [`${heading} ${shown}`, ...partLines(t.parts[key], percent)].join('\n'),
      namesRating: true,
      ...(v === 0 && { zero: true }),
    }
  }
}

/** A total the server works out: the planner's figure, with an item's own stat for weighing. */
function computed(id: string, label: string, keys: StatKey[], key: PartKey, value: (t: StatTotals) => number): StatLine {
  return { ...fromKeys(id, label, keys, breakdown(key, label, value)), total: value }
}

export interface StatGroupDef {
  title: string
  lines: StatLine[]
}

/** A stat summed from item stats: a general rating plus its melee, ranged and spell forms. */
function fromKeys(id: string, label: string, keys: StatKey[], detail?: StatLine['detail']): StatLine {
  return {
    id,
    label,
    ...(detail && { detail }),
    total: (t) => keys.reduce((n, k) => n + (t.other[k] ?? 0), 0),
    item: (i) => keys.reduce((n, k) => n + (i.stats[k] ?? 0), 0),
  }
}

const PRIMARY = ['strength', 'agility', 'stamina', 'intellect', 'spirit'] as const

/** A primary stat: its total, where it comes from, and what it gives (attack power, crit...). */
function primary(k: (typeof PRIMARY)[number]): StatLine {
  const label = k[0]!.toUpperCase() + k.slice(1)
  return {
    id: k,
    label,
    total: (t) => t.primary[k],
    item: (i) => i.stats[k] ?? 0,
    detail: (t) => {
      const v = t.primary[k]
      const gives = t.gives[k] ?? []
      return {
        text: String(v),
        title: [`${label} ${v}`, ...partLines(t.parts[k]), ...(gives.length ? ['', 'Gives:', ...gives.map((p) => partText(p))] : [])].join(
          '\n',
        ),
        namesRating: true,
        ...(v === 0 && { zero: true }),
      }
    },
  }
}

function resistance(r: Resistance): StatLine {
  return {
    id: `${r}Resistance`,
    label: r[0]!.toUpperCase() + r.slice(1),
    total: (t) => t.resistances[r] ?? 0,
    item: (i) => i.resistances?.[r] ?? 0,
  }
}

/** What loses some of its worth to diminishing returns. */
const DIMINISHED: Partial<Record<string, string>> = {
  dodge: 'Dodge rating, defense rating and Agility above your base count for less the more you have.',
  parry: 'Parry rating and defense rating count for less the more you have.',
  block: 'You block only with a shield equipped.',
}

const CANNOT = {
  parry: 'Your class can’t parry.',
  block: 'Your class can’t wear shields, so it never blocks.',
}

/**
 * Dodge, parry or block: the full chance where the class's tables allow (base, Agility, ratings
 * and talents, after diminishing returns), else what the rating and talents add.
 */
function avoidance(key: 'dodge' | 'parry' | 'block', label: string, rating: StatKey, what: string): StatLine {
  const fallback = plainPercent(key, [rating], what, key)
  return fromKeys(key, label, [rating], (t, ctx) => {
    const v = t[key]
    if (key !== 'dodge' && t.cannot?.[key]) return { text: '–', title: CANNOT[key], zero: true, namesRating: true }
    if (v === undefined) return fallback(t, ctx)
    return {
      text: pct(v),
      title: [`${what}: ${pct(v)}`, ...partLines(t.parts[key], true), ...(DIMINISHED[key] ? ['', DIMINISHED[key]] : [])].join('\n'),
    }
  })
}

/** PvE or PvP Power: progress toward 495 points, as the percentage it gives. */
function powerDetail(name: string, points: number, effect: string): StatDetail {
  const counted = Math.min(points, CAPS.power)
  return {
    text: `${pct(counted * CAPS.powerPercent).replace('%', '')} / ${pct(CAPS.power * CAPS.powerPercent)}`,
    title:
      `${name}: ${pct(counted * CAPS.powerPercent)} of ${pct(CAPS.power * CAPS.powerPercent)}\n${effect[0]!.toUpperCase()}${effect.slice(1)}.\n` +
      `0.05% a point, up to ${CAPS.power} points. Only at level 60.`,
    capped: points >= CAPS.power,
    ...(points === 0 && { zero: true }),
  }
}

/**
 * Spell crit chance, as the server works it out (Player::UpdateSpellCritChance): the class's base,
 * plus its chance per point of intellect, plus crit rating and talents.
 */
const SPELL_CRIT_LINE: StatLine = {
  id: 'spellCrit',
  label: 'Spell Crit',
  derived: true,
  total: () => 0,
  item: () => 0,
  detail: (t, ctx) => {
    const curve = ctx.crit?.spell
    const rating = ratingPercent(t, ctx, 'critSpell', ['critRating', 'critSpellRating'])
    const talents = t.bonus.critSpell ?? 0
    if (!curve && rating === undefined) return undefined
    const fromIntellect = curve ? t.primary.intellect * curve.perPoint : 0
    const total = (curve?.base ?? 0) + fromIntellect + (rating ?? 0) + talents
    const ratingTotal = (t.other.critRating ?? 0) + (t.other.critSpellRating ?? 0)
    const parts = [
      curve && `Base: ${pct(curve.base)}`,
      !!curve?.perPoint && `Intellect: +${pct(fromIntellect)} (${num(1 / curve.perPoint)} Intellect = 1%)`,
      !!ratingTotal && rating !== undefined && `Crit rating: +${pct(rating)} (${ratingTotal} rating; ${ctx.ratings?.critSpell} = 1%)`,
      ...(t.bonusParts.critSpell ?? []).map((p) => `${p.label}: +${pct(p.value)}`),
    ].filter(Boolean)
    return {
      text: pct(total),
      title:
        `Chance for a spell to crit: ${pct(total)}\n${parts.join('\n')}` +
        (curve ? '' : '\nIntellect not counted: this data has no crit tables yet.'),
    }
  },
}

/**
 * Spell hit against a level 63 boss: hit rating and talents toward 17% (spells hit a boss 83% of
 * the time, and can reach 100%). Worded like the game's Spell Hit tooltip, whose caps agree.
 */
const SPELL_HIT_LINE: StatLine = {
  id: 'spellHit',
  label: 'Spell Hit',
  derived: true,
  total: () => 0,
  item: () => 0,
  detail: (t, ctx) => {
    const rating = ratingPercent(t, ctx, 'hitSpell', ['hitRating', 'hitSpellRating'])
    if (rating === undefined) return undefined
    const parts = t.bonusParts.hitSpell ?? []
    const total = rating + (t.bonus.hitSpell ?? 0)
    const ratingTotal = (t.other.hitRating ?? 0) + (t.other.hitSpellRating ?? 0)
    const p2 = (n: number) => `${n.toFixed(2)}%`
    const racials = parts.filter((p) => p.label.endsWith(RACIAL))
    const sum = (list: Part[]) => list.reduce((n, p) => n + p.value, 0)
    const row = (label: string, value: number, note?: string) => ({ label, value: p2(value), ...(note && { note }), ...(!value && { zero: true }) })
    const tip: RichTip = {
      head: 'Spell Hit',
      total: { label: 'Total', value: p2(total) },
      // Conditional buffs get a row of their own here once the planner has them.
      rows: [
        row('Talents', sum(parts.filter((p) => p.label === 'Talents'))),
        row('Racials', sum(racials), racials.map((p) => p.label.slice(0, -RACIAL.length)).join(', ')),
        // Anything else that gives spell hit, under its own name.
        ...parts.filter((p) => p.label !== 'Talents' && !p.label.endsWith(RACIAL)).map((p) => row(p.label, p.value)),
        row('Gear', rating, ratingTotal ? `${ratingTotal} rating` : undefined),
      ],
      text: [
        `Spell Hit Rating ${ratingTotal}`,
        `Increases your spell chance to hit a target of level ${ctx.level ?? 60} by ${p2(total)}.`,
        '',
        `${p2(CAPS.hitSpell)} chance to hit is required to never miss a raid boss.`,
        `${p2(CAPS.hitSpellPlayer)} chance to hit is required to never miss a player.`,
      ],
    }
    return {
      text: `${num(total)} / ${CAPS.hitSpell}%`,
      title: richTipText(tip),
      tip,
      capped: total >= CAPS.hitSpell,
      ...(total === 0 && { zero: true }),
    }
  },
}

/** The mana line; the stats view shows the class's power type in its place when it has no mana. */
export const MANA_LINE: StatLine = computed('mana', 'Mana', ['mana'], 'mana', (t) => t.mana)

/**
 * Mana regenerated every 5 seconds while not casting: Spirit's (scaled by Intellect) and mana per
 * 5 sec. While casting only mana per 5 sec counts, plus what talents let Spirit's go on.
 */
const MANA_REGEN_LINE: StatLine = {
  ...fromKeys('manaRegen', 'Mana per 5 sec', ['manaRegen']),
  total: (t) => t.manaRegen?.notCasting ?? t.other.manaRegen ?? 0,
  detail: (t) => {
    const r = t.manaRegen
    if (!r) return undefined
    return {
      text: fmtNumber(Math.trunc(r.notCasting)),
      title: [
        `Mana regenerated every 5 seconds: ${Math.trunc(r.notCasting)} while not casting, ${Math.trunc(r.casting)} while casting`,
        ...partLines(t.parts.manaRegen),
      ].join('\n'),
      namesRating: true,
      ...(r.notCasting === 0 && { zero: true }),
    }
  },
}

/** The stats view's panels, in order: three rows of three. */
export const STAT_GROUPS: StatGroupDef[] = [
  { title: 'Attributes', lines: PRIMARY.map(primary) },
  {
    title: 'Physical',
    lines: [
      { id: 'weaponDps', label: 'Weapon DPS', decimals: 1, total: (t) => t.weaponDps, item: (i) => dps(i) },
      computed('attackPower', 'Attack Power', ['attackPower'], 'attackPower', (t) => t.attackPower),
      computed('rangedAttackPower', 'Ranged Attack Power', ['rangedAttackPower'], 'rangedAttackPower', (t) => t.rangedAttackPower),
      fromKeys('expertise', 'Expertise', ['expertiseRating'], (t, ctx) => {
        const per = ctx.ratings?.expertise
        if (!per) return undefined
        const points = (t.other.expertiseRating ?? 0) / per + (t.bonus.expertise ?? 0)
        return {
          text: `${num(points)} / ${CAPS.expertise}`,
          title:
            `${num(points)} expertise of ${CAPS.expertise}${sourceLines(t.bonusParts.expertise, '')}` +
            `${unheldLines(t, ['expertise'], '')}\n${per} rating = 1 expertise\n` +
            `Each takes 0.25% off the chance to be dodged; ${CAPS.expertise} removes a level 63 boss's 6.5%.`,
          capped: points >= CAPS.expertise,
          ...(points === 0 && { zero: true }),
        }
      }),
      fromKeys(
        'armorPenetration',
        'Armor Penetration',
        ['armorPenetrationRating'],
        plainPercent('armorPenetration', ['armorPenetrationRating'], "Ignores this much of the target's armor"),
      ),
    ],
  },
  {
    title: 'Spell',
    lines: [
      computed('spellPower', 'Spell Power', ['spellPower', 'spellDamage'], 'spellPower', (t) => t.spellPower),
      SPELL_HIT_LINE,
      SPELL_CRIT_LINE,
      fromKeys('spellPenetration', 'Spell Penetration', ['spellPenetration']),
    ],
  },
  {
    title: 'Ratings',
    lines: [
      fromKeys('hit', 'Hit', ['hitRating', 'hitMeleeRating', 'hitRangedRating', 'hitSpellRating'], (t, ctx) => {
        // Melee and ranged attacks; spells have their own line in the Spell panel.
        const meleeRating = ratingPercent(t, ctx, 'hitMelee', ['hitRating', 'hitMeleeRating'])
        const rangedRating = ratingPercent(t, ctx, 'hitRanged', ['hitRating', 'hitRangedRating'])
        if (meleeRating === undefined || rangedRating === undefined) return undefined
        const talents = t.bonus.hitMelee ?? 0
        const melee = meleeRating + talents
        const ranged = rangedRating + talents
        // Worded like the game's own Hit Rating and Off-Hand Hit tooltips, with the server's caps
        // (the game's say 8% and 27%: they leave out the 1% a boss ignores).
        const rating = (t.other.hitRating ?? 0) + (t.other.hitMeleeRating ?? 0)
        const p2 = (n: number) => `${n.toFixed(2)}%`
        const lines = [
          `Hit Rating ${rating}`,
          `Increases your melee chance to hit a target of level ${ctx.level ?? 60} by ${p2(melee)}` +
            (talents ? ` (${fromSources(t.bonusParts.hitMelee, p2)})` : ''),
          ...(ranged !== melee ? [`Ranged: ${p2(ranged)}`] : []),
          ...unheldLines(t, ['hitMelee']).split('\n').filter(Boolean),
          '',
          `${p2(CAPS.hitMelee)} chance to hit is required to never miss a raid boss.`,
          `${p2(CAPS.hitPlayer)} chance to hit is required to never miss a player.`,
          ...(ctx.dualWield
            ? [
                '',
                `Dual wielding, your auto attacks need ${p2(CAPS.hitDualWield)} to never miss a raid boss, and ` +
                  `${p2(CAPS.hitDualWieldPlayer)} a player. Abilities use the caps above.`,
              ]
            : []),
        ]
        return {
          text: `${num(melee)} / ${CAPS.hitMelee}%`,
          title: lines.join('\n'),
          namesRating: true,
          capped: melee >= CAPS.hitMelee,
          ...(melee === 0 && { zero: true }),
        }
      }),
      fromKeys('crit', 'Crit', ['critRating', 'critMeleeRating', 'critRangedRating', 'critSpellRating'], (t, ctx) => {
        // Casters see their spell figures from crit rating; the rest their melee crit chance.
        if (ctx.caster || t.critMelee === undefined) {
          return physicalOrSpell(
            { kind: 'critMelee', keys: ['critRating', 'critMeleeRating'], bonus: 'critMelee' },
            { kind: 'critSpell', keys: ['critRating', 'critSpellRating'], bonus: 'critSpell' },
            'Critical strike chance',
          )(t, ctx)
        }
        const ranged = t.critRanged !== undefined && Math.abs(t.critRanged - t.critMelee) > 0.005
        // What only ranged attacks get (Gun Specialization with a gun).
        const melee = t.bonusParts.critMelee ?? []
        const rangedOnly = (t.bonusParts.critRanged ?? []).filter((p) => !melee.some((m) => m.label === p.label && m.value === p.value))
        return {
          text: pct(t.critMelee),
          title: [
            `Melee crit chance: ${pct(t.critMelee)}`,
            ...partLines(t.parts.critMelee, true),
            ...(ranged ? [`Ranged: ${pct(t.critRanged!)}${rangedOnly.length ? ` (${fromSources(rangedOnly, pct)})` : ''}`] : []),
            ...unheldLines(t, ['critMelee', 'critRanged']).split('\n').filter(Boolean),
          ].join('\n'),
        }
      }),
      fromKeys(
        'haste',
        'Haste',
        ['hasteRating', 'hasteMeleeRating', 'hasteRangedRating', 'hasteSpellRating'],
        physicalOrSpell(
          { kind: 'hasteMelee', keys: ['hasteRating', 'hasteMeleeRating'], bonus: 'hasteMelee' },
          { kind: 'hasteSpell', keys: ['hasteRating', 'hasteSpellRating'], bonus: 'hasteSpell' },
          'Haste',
        ),
      ),
    ],
  },
  {
    title: 'PvE',
    lines: [
      {
        ...fromKeys('pvePower', 'PvE Power', ['pvePower'], (t) =>
          powerDetail(
            'PvE Power',
            t.other.pvePower ?? 0,
            'more damage to creatures and less damage from them; healing and shields get 0.02% a point in dungeons and raids',
          ),
        ),
        amountLabel: 'Points',
      },
    ],
  },
  {
    title: 'PvP',
    lines: [
      {
        ...fromKeys('pvpPower', 'PvP Power', ['pvpPower'], (t) =>
          powerDetail(
            'PvP Power',
            t.other.pvpPower ?? 0,
            'more damage to players and less damage from them; healing gets 0.02% a point in battlegrounds and High-Risk',
          ),
        ),
        amountLabel: 'Points',
      },
      fromKeys(
        'resilience',
        'Resilience',
        ['resilienceRating'],
        plainPercent('resilience', ['resilienceRating'], 'Less chance to be critically hit'),
      ),
    ],
  },
  {
    title: 'General',
    lines: [
      { ...computed('health', 'Health', ['health'], 'health', (t) => t.health) },
      MANA_LINE,
      { ...computed('armor', 'Armor', [], 'armor', (t) => t.armor), item: (i) => i.armor ?? 0 },
      fromKeys('healthRegen', 'Health per 5 sec', ['healthRegen']),
      MANA_REGEN_LINE,
    ],
  },
  {
    title: 'Defense',
    lines: [
      fromKeys('defense', 'Defense', ['defenseRating'], (t, ctx) => {
        const per = ctx.ratings?.defense
        if (!per) return undefined
        const skill = CAPS.baseDefense + (t.other.defenseRating ?? 0) / per + (t.bonus.defense ?? 0)
        return {
          text: `${Math.floor(skill)} / ${CAPS.defense}`,
          title:
            `Defense skill ${Math.floor(skill)} of ${CAPS.defense}${sourceLines(t.bonusParts.defense, '')}\n${per} rating = 1 skill\n` +
            `A level 63 boss crits 5.6% at ${CAPS.baseDefense}, 0.04% less for each point above it: ${CAPS.defense} makes you ` +
            `uncrittable. Resilience counts toward it too.`,
          capped: skill >= CAPS.defense,
          ...(skill === CAPS.baseDefense && { zero: true }),
        }
      }),
      avoidance('dodge', 'Dodge', 'dodgeRating', 'Dodge chance'),
      avoidance('parry', 'Parry', 'parryRating', 'Parry chance'),
      avoidance('block', 'Block', 'blockRating', 'Block chance'),
      computed('blockValue', 'Block Value', ['blockValue'], 'blockValue', (t) => t.blockValue),
    ],
  },
  { title: 'Resistances', lines: RESISTANCES.map(resistance) },
]

/** The stats that can be weighed. */
const ALL_LINES = STAT_GROUPS.flatMap((g) => g.lines).filter((l) => !l.derived)

/** An item with only `key`, to see which sheet line counts it. */
function oneStatItem(key: StatKey): Item {
  return {
    ...{ id: 0, name: '', quality: 0, itemLevel: 0, requiredLevel: 0, inventoryType: 0, class: -1, subclass: 0 },
    ...{ allowableClass: -1, allowableRace: -1, bonding: 0, maxCount: 0, sources: [], phase: 0 },
    stats: { [key]: 1 },
  }
}

/** Where each item stat sits on the character sheet: its group, and its place in the sheet's order. */
const STAT_PLACES = new Map<StatKey, { group: string; order: number }>()

/**
 * Item stats under the character sheet's headings (Attributes, Physical, Spell...), in the sheet's
 * order, for the stat filters. Stats no sheet line counts (Spell Healing, the "taken" ratings) go
 * under Other.
 */
export function groupStatKeys(keys: StatKey[]): { title: string; keys: StatKey[] }[] {
  const place = (key: StatKey) => {
    let found = STAT_PLACES.get(key)
    if (!found) {
      const item = oneStatItem(key)
      const lines = STAT_GROUPS.flatMap((g) => g.lines.map((line) => ({ group: g.title, line })))
      const order = lines.findIndex(({ line }) => line.item(item) !== 0)
      found = order < 0 ? { group: 'Other', order: lines.length } : { group: lines[order]!.group, order }
      STAT_PLACES.set(key, found)
    }
    return found
  }
  const groups = new Map<string, StatKey[]>()
  for (const title of [...STAT_GROUPS.map((g) => g.title), 'Other']) groups.set(title, [])
  for (const key of [...keys].sort((a, b) => place(a).order - place(b).order)) groups.get(place(key).group)!.push(key)
  return [...groups].filter(([, list]) => list.length).map(([title, list]) => ({ title, keys: list }))
}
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

/**
 * Each stat's short name in share links. Shared links hold these, so a code never changes or
 * moves to another stat; a new stat gets a new code.
 */
export const WEIGHT_CODES: Record<string, string> = {
  strength: 'str',
  agility: 'agi',
  stamina: 'sta',
  intellect: 'int',
  spirit: 'spi',
  weaponDps: 'dps',
  attackPower: 'ap',
  rangedAttackPower: 'rap',
  expertise: 'exp',
  armorPenetration: 'arp',
  spellPower: 'sp',
  spellPenetration: 'spp',
  hit: 'hit',
  crit: 'crit',
  haste: 'has',
  pvePower: 'pve',
  pvpPower: 'pvp',
  resilience: 'res',
  health: 'hp',
  mana: 'mp',
  armor: 'arm',
  healthRegen: 'hpr',
  manaRegen: 'mpr',
  defense: 'def',
  dodge: 'dod',
  parry: 'par',
  block: 'blk',
  blockValue: 'bv',
  holyResistance: 'rho',
  fireResistance: 'rfi',
  natureResistance: 'rna',
  frostResistance: 'rfr',
  shadowResistance: 'rsh',
  arcaneResistance: 'rar',
}
const WEIGHT_BY_CODE = new Map(Object.entries(WEIGHT_CODES).map(([id, code]) => [code, id]))

/** Weights in a share link: `hit1.5_crit0.8_spi-0.2`. */
export function serializeWeights(weights: Weights): string {
  return Object.entries(weights)
    .filter(([k, v]) => v !== 0 && WEIGHT_CODES[k])
    .map(([k, v]) => `${WEIGHT_CODES[k]}${v}`)
    .join('_')
}

/** Reads weights from a share link, in this format or the older `hit:1.5,crit:0.8`. */
export function parseWeights(text: string | null): Weights | undefined {
  if (!text) return undefined
  const raw: Record<string, number> = {}
  if (text.includes(':')) {
    for (const part of text.split(',')) {
      const [k, v] = part.split(':')
      if (k && v !== undefined) raw[k] = Number(v)
    }
  } else {
    for (const part of text.split('_')) {
      const m = /^([a-z]+)(-?[\d.]+)$/.exec(part)
      const id = m && WEIGHT_BY_CODE.get(m[1]!)
      if (id) raw[id] = Number(m[2])
    }
  }
  return cleanWeights(raw)
}
