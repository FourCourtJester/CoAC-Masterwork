/**
 * The talents a character has chosen, by talent ID, and what they add to its stats. Only talents
 * that change stats are offered; spec passives granted without points count by themselves.
 */
import type { ClassInfo, TalentEffect, TalentInfo } from '../data/schema.ts'

/** The rank chosen for each talent, by talent ID (1 for the first rank). */
export type TalentChoices = Record<string, number>

/** The talents shown for a class and spec: the class tree, then the spec's tree. */
export function visibleTalents(cls: ClassInfo | undefined, specId: number | undefined): { classTree: TalentInfo[]; specTree: TalentInfo[] } {
  const all = cls?.talents ?? []
  return {
    classTree: all.filter((t) => t.spec === undefined),
    specTree: specId === undefined ? [] : all.filter((t) => t.spec === specId),
  }
}

/**
 * The effects the character's talents give: the chosen rank of each chosen talent of the class
 * tree and the spec's, and the top rank of the passives granted without points.
 */
export function talentEffects(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices = {}): TalentEffect[] {
  const { classTree, specTree } = visibleTalents(cls, specId)
  return [...classTree, ...specTree].flatMap((t) => {
    const rank = t.automatic ? t.ranks.length : (choices[t.id] ?? 0)
    return rank > 0 ? (t.ranks[Math.min(rank, t.ranks.length) - 1]?.effects ?? []) : []
  })
}

/** Keeps only whole, positive ranks keyed by talent ID. */
export function cleanTalents(raw: unknown): TalentChoices | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const out: TalentChoices = {}
  for (const [k, v] of Object.entries(raw)) {
    if (/^\d+$/.test(k) && typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 5) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

/** Talents in a share link: `1001:2,1002:1`. */
export function serializeTalents(choices: TalentChoices): string {
  return Object.entries(choices)
    .map(([k, v]) => `${k}:${v}`)
    .join(',')
}

export function parseTalents(text: string | null): TalentChoices | undefined {
  if (!text) return undefined
  const raw: Record<string, number> = {}
  for (const part of text.split(',')) {
    const [k, v] = part.split(':')
    if (k && v !== undefined) raw[k] = Number(v)
  }
  return cleanTalents(raw)
}
