/**
 * The stats the planner shows, in the panels of the stats view, and how each one is read from the
 * character's totals and from an item. Each has a stable id: the key of its weight in saved
 * characters and share links.
 */
import { type CritCurve, type Item, RESISTANCES, type RatingKind, type Resistance, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import { dps } from '../browser/query.ts'
import { WEAPON_SUBCLASSES } from '../data/labels.ts'
import { CONDITIONAL, CONSUMABLES } from './talents.ts'
import { type BonusKey, joinList, multiplyPercents, type Part, type PartKey, RANGED_TYPES, SCHOOL_BITS, type StatTotals } from './totals.ts'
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
  /** Only weighed: the stats view leaves it out (Weapon DPS, which the hands' own lines show). */
  weightOnly?: true
  /** Shown only when it has a detail (Holy Spell Power, with a talent for Holy spells). */
  hideWhenEmpty?: true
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

/** "2% from talents and 1% from the Heroic Presence racial". */
function fromSources(parts: Part[] | undefined, format: (n: number) => string): string {
  const name = (label: string) =>
    label === 'Talents' ? 'talents' : label === CONDITIONAL ? 'conditionals' : label === CONSUMABLES ? 'consumables' : label.endsWith(' (racial)') ? `the ${label.slice(0, -' (racial)'.length)} racial` : label
  return joinList((parts ?? []).map((p) => `${format(p.value)} from ${name(p.label)}`))
}

/** "a mace", "an axe or fist weapon": the weapons in a mask (bits 1 << subclass). */
function weaponNames(mask: number): string {
  const names = [...new Set(Object.entries(WEAPON_SUBCLASSES).filter(([sub]) => mask & (1 << Number(sub))).map(([, n]) => n.toLowerCase()))]
  const list = names.join(' or ')
  return `${/^[aeiou]/.test(list) ? 'an' : 'a'} ${list}`
}

type TipRow = NonNullable<RichTip['rows']>[number]
type Format = (n: number) => string

/** "3.00%": percentages in tooltips, to two places like the game's. */
const p2: Format = (n) => `${n.toFixed(2)}%`
const sum = (list: Part[]) => list.reduce((n, p) => n + p.value, 0)

/** A row of a tooltip. Rows that come to nothing are left out (see `withTip`). */
const tipRow = (label: string, value: number, format: Format, note?: string): TipRow => ({
  label,
  value: format(value),
  ...(note && { note }),
})

/**
 * A bonus's sources as rows: Conditionals switched on, Talents, then Racials (named in the
 * note), then anything else under its own name.
 */
function bonusRows(parts: Part[] | undefined, format: Format, add: (list: Part[]) => number = sum): TipRow[] {
  const list = parts ?? []
  const racials = list.filter((p) => p.label.endsWith(RACIAL))
  const own = new Set(['Talents', CONDITIONAL])
  return [
    tipRow(CONDITIONAL, add(list.filter((p) => p.label === CONDITIONAL)), format),
    tipRow('Talents', add(list.filter((p) => p.label === 'Talents')), format),
    tipRow('Racials', add(racials), format, racials.map((p) => p.label.slice(0, -RACIAL.length)).join(', ')),
    ...list.filter((p) => !own.has(p.label) && !p.label.endsWith(RACIAL)).map((p) => tipRow(p.label, p.value, format)),
  ]
}

/**
 * What rating from `keys` gives (`value` in all), with the rating in the note: gear's, and
 * consumables' in a row of their own.
 */
function ratingRows(t: StatTotals, keys: StatKey[], value: number, format: Format): TipRow[] {
  const total = keys.reduce((n, k) => n + (t.other[k] ?? 0), 0)
  const consumed = keys.reduce((n, k) => n + (t.fromConsumables[k] ?? 0), 0)
  const note = (r: number) => (r ? `${r} rating` : undefined)
  const share = total ? (value * consumed) / total : 0
  return [tipRow('Gear', value - share, format, note(total - consumed)), tipRow(CONSUMABLES, share, format, note(consumed))]
}

/** Bonuses for `targets` waiting for a weapon, dimmed: they don't count yet. */
const unheldRows = (t: StatTotals, targets: BonusKey[], format: Format): TipRow[] =>
  t.unheld
    .filter((u) => targets.includes(u.target))
    .map((u) => ({
      label: u.label.endsWith(RACIAL) ? u.label.slice(0, -RACIAL.length) : u.label,
      value: format(u.value),
      note: `not counted: needs ${weaponNames(u.weapons)}${u.slot === 'ranged' ? ' in the ranged slot' : ''}`,
      zero: true,
    }))

/** A total's parts as rows ("Base", "Strength", "Gear"...), in the order they're worked out. */
const partRows = (parts: Part[] | undefined, percent = false): TipRow[] =>
  (parts ?? []).map((p) => tipRow(p.label, p.value, percent || p.percent ? p2 : fmtNumber))

/** Whether a row's shown value is nothing: "0.00%", "0". */
const showsZero = (row: TipRow) => Number(row.value.replace(/[+%]/g, '')) === 0

/**
 * A detail with its tooltip laid out; the title is the tooltip's plain form. Rows that come to
 * nothing ("Gear 0.00%") are left out, so the tooltip lists only what adds to the total.
 */
const withTip = (full: RichTip, rest: Omit<StatDetail, 'title' | 'tip'>): StatDetail => {
  const keep = <T extends { rows?: TipRow[] }>(t: T): T => (t.rows ? { ...t, rows: t.rows.filter((r) => !showsZero(r)) } : t)
  const tip = { ...keep(full), ...(full.more && { more: full.more.map(keep) }) }
  return { ...rest, title: richTipText(tip), tip }
}

/** "+2%", or "0%". */
const plus = (n: number) => (n ? `+${pct(n)}` : pct(0))

/** A rating with no cap: the percentage it adds, talents included, and what that does. */
function plainPercent(kind: RatingKind, keys: StatKey[], head: string, what?: (v: string) => string, bonus?: BonusKey) {
  return (t: StatTotals, ctx: RatingContext): StatDetail | undefined => {
    const rating = ratingPercent(t, ctx, kind, keys)
    const extra = bonus ? (t.bonus[bonus] ?? 0) : 0
    if (rating === undefined && !extra) return undefined
    const v = (rating ?? 0) + extra
    const tip: RichTip = {
      head,
      total: { label: 'Total', value: p2(v) },
      rows: [
        ...(bonus ? [...bonusRows(t.bonusParts[bonus], p2), ...unheldRows(t, [bonus], p2)] : []),
        ...ratingRows(t, keys, rating ?? 0, p2),
      ],
      ...(what && { text: [what(p2(v))] }),
    }
    return withTip(tip, { text: plus(v), ...(v === 0 && { zero: true }) })
  }
}

/** Haste's sources, applied one after another as the server does. */
const multiplied = (list: Part[]) => multiplyPercents(...list.map((p) => p.value))

/**
 * Melee and ranged figures, or spell figures for casters. When the two differ (Boon of the Hawk
 * hastes only spells), the tooltip has a table for each: the figure shown first, the other below.
 * With `multiply` (haste), the rating and each bonus multiply, as in the game: 10% and 10% make 21%.
 */
function physicalOrSpell(
  physical: { kind: RatingKind; keys: StatKey[]; bonus: BonusKey },
  spell: { kind: RatingKind; keys: StatKey[]; bonus: BonusKey },
  head: string,
  multiply = false,
) {
  const combine = multiply ? multiplyPercents : (a: number, b: number) => a + b
  return (t: StatTotals, ctx: RatingContext): StatDetail | undefined => {
    const meleeRating = ratingPercent(t, ctx, physical.kind, physical.keys)
    const castRating = ratingPercent(t, ctx, spell.kind, spell.keys)
    const meleeBonus = t.bonus[physical.bonus] ?? 0
    const castBonus = t.bonus[spell.bonus] ?? 0
    if ((meleeRating === undefined || castRating === undefined) && !meleeBonus && !castBonus) return undefined
    const figures = [
      { form: physical, label: 'Melee and ranged', rating: meleeRating ?? 0, value: combine(meleeRating ?? 0, meleeBonus) },
      { form: spell, label: 'Spells', rating: castRating ?? 0, value: combine(castRating ?? 0, castBonus) },
    ]
    // Spells' figure first for casters, melee and ranged first for the rest.
    if (ctx.caster) figures.reverse()
    const [shown, other] = figures as [(typeof figures)[0], (typeof figures)[0]]
    const split = Math.abs(shown.value - other.value) > 0.005
    const rowsOf = (f: typeof shown) => [
      ...bonusRows(t.bonusParts[f.form.bonus], p2, multiply ? multiplied : sum),
      ...unheldRows(t, [f.form.bonus], p2),
      ...ratingRows(t, f.form.keys, f.rating, p2),
    ]
    const sources = (f: typeof shown) => (t.bonusParts[f.form.bonus]?.length ?? 0) + (f.rating ? 1 : 0)
    const tip: RichTip = {
      head,
      total: { label: split ? shown.label : 'Total', value: p2(shown.value) },
      rows: rowsOf(shown),
      ...(split && { more: [{ total: { label: other.label, value: p2(other.value) }, rows: rowsOf(other) }] }),
      ...(multiply &&
        Math.max(sources(shown), split ? sources(other) : 0) > 1 && { text: ['Each source multiplies the others, as in the game: 10% and 10% make 21%.'] }),
    }
    return withTip(tip, { text: plus(shown.value), ...(shown.value === 0 && { zero: true }) })
  }
}

/** A count to one place at most: "12", "4.5". */
const fmtNumber = (n: number) => String(Number(n.toFixed(Number.isInteger(n) ? 0 : 1)))

/**
 * A total worked out from its parts (attack power from Strength, gear and talents): the total,
 * with where it comes from in the tooltip.
 */
function breakdown(key: PartKey, heading: string, value: (t: StatTotals) => number | undefined, percent = false) {
  return (t: StatTotals): StatDetail | undefined => {
    const v = value(t)
    if (v === undefined) return undefined
    const shown = percent ? pct(v) : fmtNumber(v)
    const tip: RichTip = { head: heading, total: { label: 'Total', value: percent ? p2(v) : shown }, rows: partRows(t.parts[key], percent) }
    return withTip(tip, { text: shown, ...(v === 0 && { zero: true }) })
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
      const gives = (t.gives[k] ?? []).filter((p) => p.value)
      const tip: RichTip = {
        head: label,
        total: { label: 'Total', value: String(v) },
        rows: partRows(t.parts[k]),
        // Worded like the game's: "Increases Attack Power by 40."
        text: gives.map((p) => `Increases ${p.label} by ${p.percent ? p2(p.value) : fmtNumber(p.value)}.`),
      }
      return withTip(tip, { text: String(v), ...(v === 0 && { zero: true }) })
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
function avoidance(key: 'dodge' | 'parry' | 'block', label: string, rating: StatKey): StatLine {
  const fallback = plainPercent(key, [rating], label, undefined, key)
  return fromKeys(key, label, [rating], (t, ctx) => {
    const v = t[key]
    if (key !== 'dodge' && t.cannot?.[key]) return withTip({ head: label, text: [CANNOT[key]] }, { text: '–', zero: true })
    if (v === undefined) return fallback(t, ctx)
    const tip: RichTip = {
      head: label,
      total: { label: 'Total', value: p2(v) },
      rows: partRows(t.parts[key], true),
      ...(DIMINISHED[key] && { text: [DIMINISHED[key]] }),
    }
    const onSheet = key === 'block' ? undefined : t.sheet?.[key]
    if (onSheet !== undefined && p2(onSheet) !== p2(v)) {
      tip.text = [
        ...(tip.text ?? []),
        `The game’s character sheet shows ${p2(onSheet)}: it adds these up before diminishing returns. ${p2(v)} is the chance the server rolls when you’re hit.`,
      ]
    }
    return withTip(tip, { text: pct(v) })
  })
}

/** PvE or PvP Power: progress toward 495 points, as the percentage it gives. */
function powerDetail(name: string, points: number, effect: string): StatDetail {
  const counted = Math.min(points, CAPS.power)
  const tip: RichTip = {
    head: name,
    total: { label: 'Total', value: p2(counted * CAPS.powerPercent) },
    rows: [tipRow('Gear', counted * CAPS.powerPercent, p2, points > CAPS.power ? `${points} points, ${CAPS.power} count` : `${points} points`)],
    text: [
      `${effect[0]!.toUpperCase()}${effect.slice(1)}.`,
      `${CAPS.powerPercent}% a point, up to ${CAPS.power} points (${p2(CAPS.power * CAPS.powerPercent)}). Only at level 60.`,
    ],
  }
  return withTip(tip, {
    text: `${pct(counted * CAPS.powerPercent).replace('%', '')} / ${pct(CAPS.power * CAPS.powerPercent)}`,
    capped: points >= CAPS.power,
    ...(points === 0 && { zero: true }),
  })
}

/**
 * Spell crit chance, as the server works it out (Player::UpdateSpellCritChance): the class's base,
 * plus its chance per point of intellect, plus crit rating and talents.
 */
function spellCrit(t: StatTotals, ctx: RatingContext) {
  const curve = ctx.crit?.spell
  const rating = ratingPercent(t, ctx, 'critSpell', ['critRating', 'critSpellRating'])
  const fromIntellect = curve ? t.primary.intellect * curve.perPoint : 0
  const total = (curve?.base ?? 0) + fromIntellect + (rating ?? 0) + (t.bonus.critSpell ?? 0)
  return { curve, rating, fromIntellect, total, known: !!curve || rating !== undefined }
}

const SPELL_CRIT_LINE: StatLine = {
  id: 'spellCrit',
  label: 'Spell Crit',
  derived: true,
  total: () => 0,
  item: () => 0,
  detail: (t, ctx) => {
    const { curve, rating, fromIntellect, total, known } = spellCrit(t, ctx)
    if (!known) return undefined
    const tip: RichTip = {
      head: 'Spell Crit',
      total: { label: 'Total', value: p2(total) },
      rows: [
        ...(curve ? [tipRow('Base', curve.base, p2), tipRow('Intellect', fromIntellect, p2, curve.perPoint ? `${num(1 / curve.perPoint)} Intellect = 1%` : undefined)] : []),
        ...bonusRows(t.bonusParts.critSpell, p2),
        ...ratingRows(t, ['critRating', 'critSpellRating'], rating ?? 0, p2),
      ],
      ...(!curve && { text: ['Intellect not counted: this data has no crit tables yet.'] }),
    }
    return withTip(tip, { text: pct(total) })
  },
}

const SCHOOL_NAMES = Object.fromEntries(SCHOOL_BITS.map(([, s]) => [s, s[0]!.toUpperCase() + s.slice(1)]))

/**
 * A school of magic's spell power or crit, when something adds to it for that school alone
 * (Lorescribe's Holy spell power): every spell's figure plus the school's own. Hidden otherwise.
 */
function schoolLines(kind: 'spellPower' | 'critSpell'): StatLine[] {
  return SCHOOL_BITS.map(([, school]) => {
    const name = SCHOOL_NAMES[school]!
    const label = `${name} ${kind === 'spellPower' ? 'Spell Power' : 'Spell Crit'}`
    const format = kind === 'spellPower' ? fmtNumber : p2
    return {
      id: `${school}${kind === 'spellPower' ? 'SpellPower' : 'SpellCrit'}`,
      label,
      derived: true,
      hideWhenEmpty: true,
      total: () => 0,
      item: () => 0,
      detail: (t, ctx) => {
        const own = t.schools[school]?.[kind]
        if (!own?.length) return undefined
        const all = kind === 'spellPower' ? t.spellPower : spellCrit(t, ctx).total
        const total = all + sum(own)
        const tip: RichTip = {
          head: label,
          total: { label: 'Total', value: format(total) },
          rows: [tipRow(kind === 'spellPower' ? 'Spell Power' : 'Spell Crit', all, format), ...bonusRows(own, format)],
          text: [`For ${name} spells: ${format(sum(own))} more than other spells.`],
        }
        return withTip(tip, { text: kind === 'spellPower' ? fmtNumber(total) : pct(total) })
      },
    }
  })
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
    const total = rating + (t.bonus.hitSpell ?? 0)
    const tip: RichTip = {
      head: 'Spell Hit',
      total: { label: 'Total', value: p2(total) },
      rows: [...bonusRows(t.bonusParts.hitSpell, p2), ...ratingRows(t, ['hitRating', 'hitSpellRating'], rating, p2)],
      // The game's tooltip also names the rating and what it comes to: the rows above say that.
      text: [
        `${p2(CAPS.hitSpell)} chance to hit is required to never miss a raid boss.`,
        `${p2(CAPS.hitSpellPlayer)} chance to hit is required to never miss a player.`,
      ],
    }
    return withTip(tip, { text: `${pct(total).replace('%', '')} / ${CAPS.hitSpell}%`, capped: total >= CAPS.hitSpell, ...(total === 0 && { zero: true }) })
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
    const tip: RichTip = {
      head: 'Mana per 5 sec',
      total: { label: 'Total', value: String(Math.trunc(r.notCasting)) },
      rows: partRows(t.parts.manaRegen),
      // The game's Mana Regen tooltip.
      text: [
        `${Math.trunc(r.notCasting)} mana regenerated every 5 seconds while not casting.`,
        `${Math.trunc(r.casting)} mana regenerated every 5 seconds while casting.`,
      ],
    }
    return withTip(tip, { text: fmtNumber(Math.trunc(r.notCasting)), ...(r.notCasting === 0 && { zero: true }) })
  },
}

/** The stats view's panels, in order: three rows of three. */
export const STAT_GROUPS: StatGroupDef[] = [
  { title: 'Attributes', lines: PRIMARY.map(primary) },
  {
    title: 'Physical',
    lines: [
      // Weapon DPS weighs any weapon; a hand's own weight, where it has one, weighs the weapon in that hand.
      { id: 'weaponDps', label: 'Weapon DPS', decimals: 1, total: (t) => t.weaponDps, item: (i) => dps(i), weightOnly: true },
      { id: 'mainHandDps', label: 'Main Hand DPS', decimals: 1, total: (t) => t.mainHandDps, item: (i) => dps(i) },
      { id: 'offHandDps', label: 'Off Hand DPS', decimals: 1, total: (t) => t.offHandDps, item: (i) => dps(i) },
      { id: 'rangedDps', label: 'Ranged DPS', decimals: 1, total: (t) => t.rangedDps, item: (i) => dps(i) },
      computed('attackPower', 'Attack Power', ['attackPower'], 'attackPower', (t) => t.attackPower),
      computed('rangedAttackPower', 'Ranged Attack Power', ['rangedAttackPower'], 'rangedAttackPower', (t) => t.rangedAttackPower),
      fromKeys('expertise', 'Expertise', ['expertiseRating'], (t, ctx) => {
        const per = ctx.ratings?.expertise
        if (!per) return undefined
        const fromRating = (t.other.expertiseRating ?? 0) / per
        const points = fromRating + (t.bonus.expertise ?? 0)
        const tip: RichTip = {
          head: 'Expertise',
          total: { label: 'Total', value: num(points) },
          rows: [...bonusRows(t.bonusParts.expertise, num), ...unheldRows(t, ['expertise'], num), ...ratingRows(t, ['expertiseRating'], fromRating, num)],
          text: [`Each point takes 0.25% off the chance to be dodged; ${CAPS.expertise} removes a level 63 boss's 6.5%.`],
        }
        return withTip(tip, {
          text: `${num(points)} / ${CAPS.expertise}`,
          capped: points >= CAPS.expertise,
          ...(points === 0 && { zero: true }),
        })
      }),
      fromKeys(
        'armorPenetration',
        'Armor Penetration',
        ['armorPenetrationRating'],
        plainPercent(
          'armorPenetration',
          ['armorPenetrationRating'],
          'Armor Penetration',
          (v) => `Ignores ${v} of the target's armor.`,
          'armorPenetration',
        ),
      ),
    ],
  },
  {
    title: 'Spell',
    lines: [
      computed('spellPower', 'Spell Power', ['spellPower', 'spellDamage'], 'spellPower', (t) => t.spellPower),
      ...schoolLines('spellPower'),
      computed('spellHealing', 'Bonus Healing', ['spellHealing'], 'spellHealing', (t) => t.spellHealing),
      SPELL_HIT_LINE,
      SPELL_CRIT_LINE,
      ...schoolLines('critSpell'),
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
        // The game's Hit Rating and Off-Hand Hit tooltips, with the server's caps (the game's say
        // 8% and 27%: they leave out the 1% a boss ignores).
        const tip: RichTip = {
          head: 'Hit',
          total: { label: 'Total', value: p2(melee) },
          rows: [
            ...bonusRows(t.bonusParts.hitMelee, p2),
            ...unheldRows(t, ['hitMelee'], p2),
            ...ratingRows(t, ['hitRating', 'hitMeleeRating'], meleeRating, p2),
          ],
          text: [
            ...(ranged !== melee ? [`Ranged attacks: ${p2(ranged)} chance to hit.`, ''] : []),
            `${p2(CAPS.hitMelee)} chance to hit is required to never miss a raid boss.`,
            `${p2(CAPS.hitPlayer)} chance to hit is required to never miss a player.`,
            ...(ctx.dualWield
              ? [
                  '',
                  `Dual wielding, your auto attacks need ${p2(CAPS.hitDualWield)} to never miss a raid boss, and ` +
                    `${p2(CAPS.hitDualWieldPlayer)} a player. Abilities use the caps above.`,
                ]
              : []),
          ],
        }
        return withTip(tip, { text: `${pct(melee).replace('%', '')} / ${CAPS.hitMelee}%`, capped: melee >= CAPS.hitMelee, ...(melee === 0 && { zero: true }) })
      }),
      fromKeys('crit', 'Crit', ['critRating', 'critMeleeRating', 'critRangedRating', 'critSpellRating'], (t, ctx) => {
        // Casters see their spell figures from crit rating; the rest their melee crit chance.
        if (ctx.caster || t.critMelee === undefined) {
          return physicalOrSpell(
            { kind: 'critMelee', keys: ['critRating', 'critMeleeRating'], bonus: 'critMelee' },
            { kind: 'critSpell', keys: ['critRating', 'critSpellRating'], bonus: 'critSpell' },
            'Crit',
          )(t, ctx)
        }
        const ranged = t.critRanged !== undefined && Math.abs(t.critRanged - t.critMelee) > 0.005
        // What only ranged attacks get (Gun Specialization with a gun).
        const melee = t.bonusParts.critMelee ?? []
        const rangedOnly = (t.bonusParts.critRanged ?? []).filter((p) => !melee.some((m) => m.label === p.label && m.value === p.value))
        const curve = ctx.crit?.melee
        const part = (label: string) => (t.parts.critMelee ?? []).find((p) => p.label === label)?.value ?? 0
        const tip: RichTip = {
          head: 'Crit',
          total: { label: 'Total', value: p2(t.critMelee) },
          rows: [
            tipRow('Base', part('Base'), p2),
            tipRow('Agility', part('Agility'), p2, curve?.perPoint ? `${num(1 / curve.perPoint)} Agility = 1%` : undefined),
            ...bonusRows(melee, p2),
            ...unheldRows(t, ['critMelee', 'critRanged'], p2),
            ...ratingRows(t, ['critRating', 'critMeleeRating'], part('Crit rating'), p2),
          ],
          ...(ranged && {
            text: [`Ranged attacks: ${p2(t.critRanged!)} chance to crit${rangedOnly.length ? ` (${fromSources(rangedOnly, p2)})` : ''}.`],
          }),
        }
        return withTip(tip, { text: pct(t.critMelee) })
      }),
      fromKeys(
        'haste',
        'Haste',
        ['hasteRating', 'hasteMeleeRating', 'hasteRangedRating', 'hasteSpellRating'],
        physicalOrSpell(
          { kind: 'hasteMelee', keys: ['hasteRating', 'hasteMeleeRating'], bonus: 'hasteMelee' },
          { kind: 'hasteSpell', keys: ['hasteRating', 'hasteSpellRating'], bonus: 'hasteSpell' },
          'Haste',
          true,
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
        plainPercent('resilience', ['resilienceRating'], 'Resilience', (v) => `Reduces your chance to be critically hit by ${v}.`),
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
        const fromRating = (t.other.defenseRating ?? 0) / per
        const skill = CAPS.baseDefense + fromRating + (t.bonus.defense ?? 0)
        const tip: RichTip = {
          head: 'Defense',
          total: { label: 'Total', value: String(Math.floor(skill)) },
          rows: [
            tipRow('Base', CAPS.baseDefense, fmtNumber),
            ...bonusRows(t.bonusParts.defense, fmtNumber),
            ...ratingRows(t, ['defenseRating'], fromRating, fmtNumber),
          ],
          text: [
            `A level 63 boss crits 5.6% at ${CAPS.baseDefense}, 0.04% less for each point above it: ${CAPS.defense} makes you ` +
              `uncrittable. Resilience counts toward it too.`,
          ],
        }
        return withTip(tip, { text: `${Math.floor(skill)} / ${CAPS.defense}`, capped: skill >= CAPS.defense, ...(skill === CAPS.baseDefense && { zero: true }) })
      }),
      avoidance('dodge', 'Dodge', 'dodgeRating'),
      avoidance('parry', 'Parry', 'parryRating'),
      avoidance('block', 'Block', 'blockRating'),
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

/** The lines that weigh a weapon's DPS: each counts only for the weapon in its own slot. */
const DPS_LINES = new Set(['weaponDps', 'mainHandDps', 'offHandDps', 'rangedDps'])

/**
 * What a point of `item`'s DPS is worth in `slot` (a gear slot's key): a ranged weapon goes by
 * Ranged DPS, a weapon in the off hand by Off Hand DPS, any other (a two-hander too) by Main Hand
 * DPS; without that weight, by Weapon DPS.
 */
export function dpsWeight(item: Item, weights: Weights, slot?: string): number {
  const own = RANGED_TYPES.has(item.inventoryType) ? 'rangedDps' : slot === 'offHand' ? 'offHandDps' : 'mainHandDps'
  return weights[own] ?? weights.weaponDps ?? 0
}

/**
 * An item's score: each of its stats times that stat's weight, summed. `slot` is the gear slot
 * it's scored for, which picks the weight for a weapon's DPS (`dpsWeight`).
 */
export function itemScore(item: Item, weights: Weights, slot?: string): number {
  let score = dpsWeight(item, weights, slot) * dps(item)
  for (const line of ALL_LINES) {
    if (DPS_LINES.has(line.id)) continue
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
  mainHandDps: 'mhd',
  offHandDps: 'ohd',
  rangedDps: 'rgd',
  attackPower: 'ap',
  rangedAttackPower: 'rap',
  expertise: 'exp',
  armorPenetration: 'arp',
  spellPower: 'sp',
  spellHealing: 'heal',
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
