/**
 * The talents a character has chosen, by talent ID, and what they add to its stats and the weapons
 * it can wield. Talents granted without points count by themselves once what they need is learned;
 * the spec's signature talent counts at rank 1 at least.
 */
import type { ClassBuff, ClassInfo, TalentEffect, TalentInfo, Wield } from '../../coac-spellbook/schema/schema.ts'
import { learnedRanks, trees } from './talentTree.ts'

/**
 * The rank chosen for each talent, by talent ID (1 for the first rank), `<id>d` set to 1 when the
 * debuff the talent puts on enemies is kept up on the target, `<id>b` when its conditional is
 * switched on, and `<spell>s` when the class's stance or buff of that spell is.
 */
export type TalentChoices = Record<string, number>

/** The choice key saying a talent's debuff is kept up on the target. */
export const debuffKey = (id: number): string => `${id}d`

/** The choice key saying a conditional (a buff the character casts, a proc's buff, a form) is up. */
export const buffKey = (id: number): string => `${id}b`

/** The choice key saying a class's stance or long buff (by its first rank's spell ID) is up. */
export const classBuffKey = (id: number): string => `${id}s`

/** An effect with where it comes from in the stat breakdowns: "Talents" unless it says otherwise. */
export type SourcedEffect = TalentEffect & { source?: string }

/** Where a conditional buff's stats show in the stat breakdowns. */
export const CONDITIONAL = 'Conditional'

/** Where consumables' stats show in the stat breakdowns. */
export const CONSUMABLES = 'Consumables'

/** Whether a talent is a buff the character casts (it lasts a while): counted while switched on. */
export function isBuff(t: TalentInfo): boolean {
  return t.ranks.some((r) => r.effects.some((e) => e.notCounted === 'active'))
}

/** Why an effect isn't always on, where the player can switch it on: cast, from a proc, in a form. */
const CONDITIONAL_KINDS = new Set<TalentEffect['notCounted']>(['active', 'proc', 'form'])

/** Whether an effect is a conditional: counted while the player switches its talent on. */
export const isConditionalEffect = (e: TalentEffect): boolean => CONDITIONAL_KINDS.has(e.notCounted)
/**
 * Why an effect isn't in the stats, if it isn't. A bonus for some schools of magic is: on their own
 * lines (Holy Spell Power).
 */
export const uncounted = (e: TalentEffect): TalentEffect['notCounted'] => (e.notCounted === 'school' && e.schools ? undefined : e.notCounted)

/**
 * Whether a talent does something only some of the time, which the player can switch on: a buff
 * it casts, the buff a proc gives (at its most stacks), or a bonus in a form.
 */
export function isConditional(t: TalentInfo): boolean {
  return t.ranks.some((r) => r.effects.some(isConditionalEffect))
}

/** Whether a talent puts a debuff on enemies that helps the character (more hit or crit on them). */
export function hasDebuff(t: TalentInfo): boolean {
  return t.ranks.some((r) => r.effects.some((e) => e.debuff))
}

/** One tier of a track: the options of one free choice, of which the player picks at most one. */
export interface TrackTier {
  group: number
  level?: number
  options: TalentInfo[]
}

/** Every tier of the track, conditional buffs' included, in level order. */
function trackTiers(all: TalentInfo[]): TrackTier[] {
  const tiers = new Map<number, TrackTier>()
  for (const t of all) {
    if (!t.choiceGroup) continue
    let tier = tiers.get(t.choiceGroup)
    if (!tier) tiers.set(t.choiceGroup, (tier = { group: t.choiceGroup, ...(t.level !== undefined && { level: t.level }), options: [] }))
    tier.options.push(t)
  }
  return [...tiers.values()].sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.group - b.group)
}

/** Whether a tier of the track holds only conditional buffs: they're listed as such, not as a choice. */
const buffTier = (tier: TrackTier) => tier.options.every(isBuff)

/**
 * The free choices for a class and spec, apart from the trees: the track (a support's buffs: one
 * option per tier), tiers in level order, and the track's options that are conditional buffs alone
 * in their tier (Flourishing Growth): those are listed with the conditional buffs, switched on to
 * count, instead of picked in the track.
 */
export function trackTalents(cls: ClassInfo | undefined, specId: number | undefined): { track: TrackTier[]; trackBuffs: TalentInfo[] } {
  const all = (cls?.talents ?? []).filter((t) => t.spec === undefined || t.spec === specId)
  const tiers = trackTiers(all)
  return {
    track: tiers.filter((tier) => !buffTier(tier)),
    trackBuffs: tiers.filter(buffTier).flatMap((tier) => tier.options),
  }
}

/**
 * The character's talents and the rank of each: the ranks learned in the class tree and the
 * spec's (bought, the signature, and those granted), and the option picked in each tier of the
 * track. A saved build breaking the trees' rules still counts as saved; the Talents view says what
 * it breaks.
 */
function activeTalents(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices): [TalentInfo, number][] {
  const { classTree, specTree } = trees(cls, specId)
  const ranks = learnedRanks(cls, specId, choices)
  const track = trackTiers((cls?.talents ?? []).filter((t) => t.spec === undefined || t.spec === specId))
  // One option per tier of the track: the first chosen counts.
  const picked = track.flatMap((tier) => tier.options.filter((t) => choices[t.id]).slice(0, 1))
  return [
    ...[...classTree, ...specTree].flatMap((t): [TalentInfo, number][] => (ranks.has(t.id) ? [[t, ranks.get(t.id)!]] : [])),
    ...picked.map((t): [TalentInfo, number] => [t, Math.min(choices[t.id]!, t.ranks.length)]),
  ]
}

/** The rank of each talent the character has: learned in its trees, or picked in the track. */
export function talentRanks(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): Map<number, number> {
  return new Map(activeTalents(cls, specId, choices).map(([t, rank]) => [t.id, rank]))
}

/**
 * The class's stances and buffs the character has: those every class member learns, and those a
 * talent teaches while it's learned (Aspect of the Cosmos).
 */
export function classBuffs(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): ClassBuff[] {
  const buffs = cls?.buffs ?? []
  if (!buffs.some((b) => b.talent !== undefined)) return buffs
  const ranks = talentRanks(cls, specId, choices)
  return buffs.filter((b) => b.talent === undefined || ranks.has(b.talent))
}

/** The choices without the stances and buffs of talents no longer learned: they go with the talent. */
export function dropUntaughtBuffs(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices): TalentChoices {
  const had = new Set(classBuffs(cls, specId, choices))
  const gone = (cls?.buffs ?? []).filter((b) => !had.has(b) && choices[classBuffKey(b.id)])
  if (!gone.length) return choices
  const next = { ...choices }
  for (const b of gone) delete next[classBuffKey(b.id)]
  return next
}

/**
 * The class's stances and buffs switched on that count: of the buffs sharing an exclusive group,
 * only the first switched on (a saved build or link may have more), and a talent's only while it's
 * learned.
 */
export function activeClassBuffs(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): ClassBuff[] {
  const taken = new Set<number>()
  return classBuffs(cls, specId, choices).filter((b) => {
    if (!choices[classBuffKey(b.id)]) return false
    if (b.groups?.some((g) => taken.has(g))) return false
    for (const g of b.groups ?? []) taken.add(g)
    return true
  })
}

/** Buffs that can't be up at the same time: they share an exclusive group. */
const exclusiveWith = (a: ClassBuff, b: ClassBuff) => a !== b && !!a.groups?.some((g) => b.groups?.includes(g))

/** The choices with a class's stance or buff switched on, dropping the others of its groups, or off. */
export function setClassBuff(cls: ClassInfo | undefined, choices: TalentChoices, buff: ClassBuff, up: boolean): TalentChoices {
  const next = { ...choices }
  if (up) {
    for (const o of cls?.buffs ?? []) if (o.id !== buff.id && exclusiveWith(o, buff)) delete next[classBuffKey(o.id)]
    next[classBuffKey(buff.id)] = 1
  } else delete next[classBuffKey(buff.id)]
  return next
}

/**
 * The choices with a talent's conditional switched on or off. A track's buff (`trackBuffs`) is
 * picked with it, and drops the other options of its tier.
 */
export function setConditional(trackBuffs: TalentInfo[], choices: TalentChoices, talent: TalentInfo, up: boolean): TalentChoices {
  const next = { ...choices }
  if (trackBuffs.some((t) => t.id === talent.id)) {
    for (const o of trackBuffs.filter((t) => t.choiceGroup === talent.choiceGroup)) {
      delete next[o.id]
      delete next[buffKey(o.id)]
    }
    if (up) next[talent.id] = 1
  }
  if (up) next[buffKey(talent.id)] = 1
  else delete next[buffKey(talent.id)]
  return next
}

/** A class buff by itself, or a set of them that are one at a time. */
export type ClassBuffEntry = { buff: ClassBuff } | { name: string; stances: boolean; options: ClassBuff[] }

/**
 * A class's stances and buffs as the Conditionals view shows them: one at a time where they
 * can't be up together (a single choice, with a name such as "Boon" or "Instinct" from the
 * buffs' own names), else each by itself: the stances first, then the other choices, then the
 * buffs on their own, each in the class's order.
 */
export function classBuffChoices(buffs: ClassBuff[]): ClassBuffEntry[] {
  const placed = new Set<ClassBuff>()
  const entries = buffs.flatMap((b): ClassBuffEntry[] => {
    if (placed.has(b)) return []
    // The buffs it can't be up with, and theirs in turn.
    const options = [b]
    for (let i = 0; i < options.length; i++)
      for (const o of buffs) if (!options.includes(o) && exclusiveWith(options[i]!, o)) options.push(o)
    // A single choice only when each rules out every other; otherwise they stay apart.
    const single = options.length > 1 && options.every((x) => options.every((y) => x === y || exclusiveWith(x, y)))
    if (!single) return [{ buff: b }]
    options.sort((x, y) => buffs.indexOf(x) - buffs.indexOf(y))
    for (const o of options) placed.add(o)
    const stances = options.every((o) => o.stance)
    return [{ name: sharedName(options.map((o) => o.name)) ?? (stances ? 'Stance' : 'Buff'), stances, options }]
  })
  // Stances first, then the other one-at-a-time sets, then the buffs on their own.
  const rank = (e: ClassBuffEntry) => ('buff' in e ? 2 : e.stances ? 0 : 1)
  return entries.sort((x, y) => rank(x) - rank(y))
}

/**
 * The words that names share at their start or their end, without a trailing "of" or "the":
 * "Boon" from Boon of the Bear and Boon of the Hawk, "Instinct" from Grove and Primal Instinct.
 */
export function sharedName(names: string[]): string | undefined {
  const words = names.map((n) => n.replace(/[’‘]/g, "'").replace(/:/g, '').split(/\s+/))
  const common = (pick: (w: string[], i: number) => string | undefined) => {
    const out: string[] = []
    for (let i = 0; ; i++) {
      const w = pick(words[0]!, i)
      if (w === undefined || words.some((n) => pick(n, i) !== w)) return out
      out.push(w)
    }
  }
  const lead = common((w, i) => w[i])
  const trail = common((w, i) => w[w.length - 1 - i]).reverse()
  while (lead.length && /^(of|the)$/i.test(lead.at(-1)!)) lead.pop()
  while (trail.length && /^(of|the)$/i.test(trail[0]!)) trail.shift()
  const name = (lead.length ? lead : trail).join(' ')
  return name || undefined
}

/** The talents boosting a buff that the character has, with how much each adds at its rank. */
export function buffBoostsHad(buff: ClassBuff, ranks: Map<number, number>): { talent: number; value: number; percent: boolean; effects?: number[] }[] {
  return (buff.boosts ?? []).flatMap((b) => {
    const rank = ranks.get(b.talent)
    const value = rank ? (b.ranks[Math.min(rank, b.ranks.length) - 1] ?? 0) : 0
    return value ? [{ talent: b.talent, value, percent: !!b.percent, ...(b.effects && { effects: b.effects }) }] : []
  })
}

/**
 * A buff's effects as the character casts it, with the boosts of its talents at their ranks: as
 * the server adds spell modifiers, those on all its effects first, then those on one, each step
 * the flat ones added and then the percentages, the value rounded toward zero.
 */
export function boostedBuffEffects(buff: ClassBuff, ranks: Map<number, number>): TalentEffect[] {
  const had = buffBoostsHad(buff, ranks)
  if (!had.length) return buff.effects
  const step = (v: number, boosts: typeof had) => {
    if (!boosts.length) return v
    const flat = boosts.filter((b) => !b.percent).reduce((n, b) => n + b.value, 0)
    const pct = boosts.filter((b) => b.percent).reduce((n, b) => n + b.value, 0)
    return Math.trunc((v + flat) * (1 + pct / 100) + Math.sign(v + flat) * 1e-6)
  }
  return buff.effects.map((e, i) => {
    const value = step(
      step(
        e.value,
        had.filter((b) => !b.effects),
      ),
      had.filter((b) => b.effects?.includes(i)),
    )
    return value === e.value ? e : { ...e, value }
  })
}

/**
 * What the class's stances and buffs switched on give, with their talents' boosts: under
 * Conditional in the stat breakdowns. What the planner doesn't count stays not counted.
 */
export function classBuffEffects(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): SourcedEffect[] {
  const buffs = activeClassBuffs(cls, specId, choices)
  if (!buffs.length) return []
  const ranks = talentRanks(cls, specId, choices)
  return buffs.flatMap((b) =>
    boostedBuffEffects(b, ranks).map((e): SourcedEffect => {
      if (e.notCounted && !isConditionalEffect(e)) return e
      const { notCounted: _, stacks: __, ...counted } = e
      return { ...counted, source: CONDITIONAL }
    }),
  )
}

/**
 * The conditionals the character's talents give (buffs it casts, procs' buffs, bonuses in a form),
 * with the rank of each: listed to be switched on. A track's buff alone in its tier counts as had:
 * switching it on picks it.
 */
export function conditionalBuffs(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): [TalentInfo, number][] {
  const had = activeTalents(cls, specId, choices).filter(([t]) => isConditional(t))
  const { trackBuffs } = trackTalents(cls, specId)
  const extra = trackBuffs.filter((t) => !had.some(([h]) => h.id === t.id)).map((t): [TalentInfo, number] => [t, t.ranks.length])
  return [...had, ...extra]
}

/**
 * The effects the character's talents give: a debuff on the target only while it's kept up, a
 * conditional's (a cast buff, a proc's buff, a form's bonus) only while it's switched on (under
 * Conditional in the stat breakdowns).
 */
export function talentEffects(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): SourcedEffect[] {
  return activeTalents(cls, specId, choices).flatMap(([t, rank]) =>
    (t.ranks[rank - 1]?.effects ?? []).flatMap((e): SourcedEffect[] => {
      if (e.debuff && !choices[debuffKey(t.id)]) return []
      if (!isConditionalEffect(e) || !choices[buffKey(t.id)]) return [e]
      const { notCounted: _, stacks: __, ...counted } = e
      return [{ ...counted, source: CONDITIONAL }]
    }),
  )
}

/** What the character's talents let it wield, all together. */
export function talentWield(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): Wield {
  const out: Wield = {}
  for (const [{ wield }] of activeTalents(cls, specId, choices)) {
    if (!wield) continue
    if (wield.titanGrip) out.titanGrip = true
    if (wield.polearms) out.polearms = true
    if (wield.dualWield) out.dualWield = true
    if (wield.shield) out.shield = (out.shield ?? 0) | wield.shield
    for (const key of ['weapons', 'armor'] as const) {
      if (wield[key]) out[key] = [...new Set([...(out[key] ?? []), ...wield[key]!])].sort((a, b) => a - b)
    }
  }
  return out
}

/**
 * Keeps only whole, positive ranks keyed by talent ID, debuffs kept up (`<id>d`: 1), buffs on
 * (`<id>b`: 1) and the class's stances and buffs on (`<spell>s`: 1).
 */
export function cleanTalents(raw: unknown): TalentChoices | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: TalentChoices = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== 'number' || !Number.isInteger(v)) continue
    if (/^\d+$/.test(k) && v > 0 && v <= 5) out[k] = v
    else if (/^\d+[dbs]$/.test(k) && v === 1) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

/**
 * Talents in a share link, talent ID and rank: `1001-2_1002-1`, `1002d-1` for a debuff kept up,
 * `1003b-1` for a conditional buff switched on and `25780s-1` for the class's stance or buff.
 */
export function serializeTalents(choices: TalentChoices): string {
  return Object.entries(choices)
    .map(([k, v]) => `${k}-${v}`)
    .join('_')
}

/** Reads talents from a share link, in this format or the older `1001:2,1002:1`. */
export function parseTalents(text: string | null): TalentChoices | undefined {
  if (!text) return undefined
  const raw: Record<string, number> = {}
  for (const part of text.split(/[_,]/)) {
    const [k, v] = part.split(/[-:]/)
    if (k && v !== undefined) raw[k] = Number(v)
  }
  return cleanTalents(raw)
}
