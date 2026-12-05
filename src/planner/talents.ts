/**
 * The talents a character has chosen, by talent ID, and what they add to its stats and the weapons
 * it can wield. Talents granted without points count by themselves once what they need is learned;
 * the spec's signature talent counts at rank 1 at least.
 */
import type { ClassInfo, TalentEffect, TalentInfo, Wield } from '../data/schema.ts'
import { learnedRanks, trees } from './talentTree.ts'

/**
 * The rank chosen for each talent, by talent ID (1 for the first rank), and `<id>d` set to 1 when
 * the debuff the talent puts on enemies is kept up on the target.
 */
export type TalentChoices = Record<string, number>

/** The choice key saying a talent's debuff is kept up on the target. */
export const debuffKey = (id: number): string => `${id}d`

/** The choice key saying a conditional (a buff the character casts, a proc's buff, a form) is up. */
export const buffKey = (id: number): string => `${id}b`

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
  }
  return out
}

/** Keeps only whole, positive ranks keyed by talent ID, debuffs kept up (`<id>d`: 1) and buffs on (`<id>b`: 1). */
export function cleanTalents(raw: unknown): TalentChoices | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: TalentChoices = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== 'number' || !Number.isInteger(v)) continue
    if (/^\d+$/.test(k) && v > 0 && v <= 5) out[k] = v
    else if (/^\d+[db]$/.test(k) && v === 1) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

/**
 * Talents in a share link, talent ID and rank: `1001-2_1002-1`, `1002d-1` for a debuff kept up and
 * `1003b-1` for a conditional buff switched on.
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
