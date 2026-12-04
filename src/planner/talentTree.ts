/**
 * The talent trees' rules, as CoAC's server checks a build (src/server/coa/AscensionCoATalentState.cpp):
 * each tree has its points (the class tree's, and the active spec's), a talent unlocks once enough
 * points are spent in its tree on talents that unlock sooner, and needs what it `requires` learned
 * first. The spec's signature talent comes with the spec at rank 1, out of the class tree's points.
 */
import type { ClassInfo, TalentInfo } from '../data/schema.ts'
import type { TalentChoices } from './talents.ts'

/** The points at the level cap, when the data doesn't say: CoAC's at level 60. */
export const DEFAULT_TALENT_POINTS = { class: 26, spec: 25 } as const

/** The points to spend in the class tree and in the spec's. */
export function talentPoints(cls: ClassInfo | undefined): { class: number; spec: number } {
  return cls?.talentPoints ?? DEFAULT_TALENT_POINTS
}

/** Whether the player buys the talent's ranks with points (not granted, not a free choice). */
export const isBought = (t: TalentInfo): boolean => !t.automatic && !t.choiceGroup

/** Whether the talent comes with the spec (its signature): at least rank 1, never unlearned. */
export const isSignature = (t: TalentInfo, specId: number | undefined): boolean =>
  specId !== undefined && (t.signature?.includes(specId) ?? false)

/** The two trees a character spends points in: the class tree and its spec's, free choices aside. */
export function trees(cls: ClassInfo | undefined, specId: number | undefined): { classTree: TalentInfo[]; specTree: TalentInfo[] } {
  const all = cls?.talents ?? []
  return {
    classTree: all.filter((t) => t.spec === undefined && !t.choiceGroup),
    specTree: specId === undefined ? [] : all.filter((t) => t.spec === specId && !t.choiceGroup),
  }
}

/**
 * The rank of each talent the character has in its two trees: the rank bought of each bought
 * talent (its signature at least 1), and the top rank of each granted one whose `requires` are all
 * learned. Free choices aren't in it.
 */
export function learnedRanks(cls: ClassInfo | undefined, specId: number | undefined, choices: TalentChoices): Map<number, number> {
  const { classTree, specTree } = trees(cls, specId)
  const all = [...classTree, ...specTree]
  const ranks = new Map<number, number>()
  for (const t of all) {
    if (!isBought(t)) continue
    let rank = Math.min(choices[t.id] ?? 0, t.ranks.length)
    if (isSignature(t, specId)) rank = Math.max(rank, 1)
    if (rank > 0) ranks.set(t.id, rank)
  }
  // Granted talents, once what each needs is learned (one may need another granted one).
  for (let changed = true; changed; ) {
    changed = false
    for (const t of all) {
      if (!t.automatic || ranks.has(t.id)) continue
      if ((t.requires ?? []).every((id) => ranks.has(id))) {
        ranks.set(t.id, t.ranks.length)
        changed = true
      }
    }
  }
  return ranks
}

/** The points spent in a tree. */
export function spentIn(tree: TalentInfo[], ranks: Map<number, number>): number {
  return tree.reduce((n, t) => n + (t.cost ?? 0) * (ranks.get(t.id) ?? 0), 0)
}

/** The points spent in a tree on talents that unlock before `threshold` points: what unlocks it. */
export function investedBelow(tree: TalentInfo[], ranks: Map<number, number>, threshold: number): number {
  return tree.reduce((n, t) => n + ((t.unlock ?? 0) < threshold ? (t.cost ?? 0) * (ranks.get(t.id) ?? 0) : 0), 0)
}

/** Why a talent can't take another rank or give one back. */
export type TalentBlock =
  | { kind: 'max' }
  | { kind: 'points' }
  | { kind: 'unlock'; missing: number }
  | { kind: 'requires'; names: string[] }
  | { kind: 'granted' }
  | { kind: 'signature' }
  | { kind: 'needed'; names: string[] }

/** A rule a saved build breaks: too many points in a tree, or a talent locked or missing what it needs. */
export type TalentProblem =
  | { kind: 'points'; tree: 'class' | 'spec'; spent: number; points: number }
  | { kind: 'unlock'; talent: TalentInfo; missing: number }
  | { kind: 'requires'; talent: TalentInfo; names: string[] }

/** The talent trees of a class and spec, with the character's ranks and the rules on changing them. */
export class TalentTree {
  readonly classTree: TalentInfo[]
  readonly specTree: TalentInfo[]
  readonly points: { class: number; spec: number }
  readonly ranks: Map<number, number>
  private readonly byId: Map<number, TalentInfo>

  constructor(
    private readonly cls: ClassInfo | undefined,
    private readonly specId: number | undefined,
    private readonly choices: TalentChoices,
  ) {
    ;({ classTree: this.classTree, specTree: this.specTree } = trees(cls, specId))
    this.points = talentPoints(cls)
    this.ranks = learnedRanks(cls, specId, choices)
    this.byId = new Map([...this.classTree, ...this.specTree].map((t) => [t.id, t]))
  }

  /** The rank the character has of a talent; 0 when it hasn't it. */
  rank(t: TalentInfo): number {
    return this.ranks.get(t.id) ?? 0
  }

  /** The tree a talent is in, and its points. */
  treeOf(t: TalentInfo): { tree: TalentInfo[]; points: number; key: 'class' | 'spec' } {
    return t.spec === undefined
      ? { tree: this.classTree, points: this.points.class, key: 'class' }
      : { tree: this.specTree, points: this.points.spec, key: 'spec' }
  }

  spent(key: 'class' | 'spec'): number {
    return spentIn(key === 'class' ? this.classTree : this.specTree, this.ranks)
  }

  /** The points still to spend in a tree before the talent unlocks; 0 once it has. */
  missingToUnlock(t: TalentInfo, ranks = this.ranks): number {
    if (!t.unlock) return 0
    return Math.max(0, t.unlock - investedBelow(this.treeOf(t).tree, ranks, t.unlock))
  }

  /** The names of what a talent needs that isn't learned. */
  missingRequired(t: TalentInfo, ranks = this.ranks): string[] {
    return (t.requires ?? []).filter((id) => !ranks.has(id)).map((id) => this.byId.get(id)?.name ?? `Talent ${id}`)
  }

  /** Why the talent can't take another rank, or undefined when it can. */
  addBlock(t: TalentInfo): TalentBlock | undefined {
    if (!isBought(t)) return { kind: 'granted' }
    const rank = this.rank(t)
    if (rank >= t.ranks.length) return { kind: 'max' }
    const names = this.missingRequired(t)
    if (names.length) return { kind: 'requires', names }
    const missing = this.missingToUnlock(t)
    if (missing) return { kind: 'unlock', missing }
    const { key, points } = this.treeOf(t)
    if (this.spent(key) + (t.cost ?? 0) > points) return { kind: 'points' }
    return undefined
  }

  /**
   * Why the talent can't give back a rank, or undefined when it can: it's granted, or the spec's
   * signature at rank 1, or another talent learned needs it (to unlock or as a requirement). A build
   * that already breaks a rule may still give back a rank that breaks nothing new.
   */
  removeBlock(t: TalentInfo): TalentBlock | undefined {
    if (!isBought(t)) return { kind: 'granted' }
    const rank = this.rank(t)
    if (rank <= 0) return { kind: 'max' }
    if (rank === 1 && isSignature(t, this.specId)) return { kind: 'signature' }
    const after = learnedRanks(this.cls, this.specId, { ...this.choices, [t.id]: rank - 1 })
    const before = new Set(this.problems().map(problemKey))
    const names = this.problems(after).flatMap((p) => (p.kind !== 'points' && !before.has(problemKey(p)) ? [p.talent.name] : []))
    return names.length ? { kind: 'needed', names: [...new Set(names)] } : undefined
  }

  /** The rules the build breaks (a saved build, or one made with older data). */
  problems(ranks = this.ranks): TalentProblem[] {
    const out: TalentProblem[] = []
    for (const key of ['class', 'spec'] as const) {
      const spent = spentIn(key === 'class' ? this.classTree : this.specTree, ranks)
      const points = this.points[key]
      if (spent > points) out.push({ kind: 'points', tree: key, spent, points })
    }
    for (const t of [...this.classTree, ...this.specTree]) {
      if (!isBought(t) || !ranks.has(t.id)) continue
      const names = this.missingRequired(t, ranks)
      if (names.length) out.push({ kind: 'requires', talent: t, names })
      const missing = this.missingToUnlock(t, ranks)
      if (missing) out.push({ kind: 'unlock', talent: t, missing })
    }
    return out
  }

  /** The choices with one more rank of the talent, or one fewer. */
  withRank(t: TalentInfo, rank: number): TalentChoices {
    const next = { ...this.choices }
    if (rank > 0) next[t.id] = rank
    else delete next[t.id]
    return next
  }

  /** The choices with nothing bought in one tree (the signature stays). */
  reset(key: 'class' | 'spec'): TalentChoices {
    const next = { ...this.choices }
    for (const t of key === 'class' ? this.classTree : this.specTree) if (isBought(t)) delete next[t.id]
    return next
  }
}

const problemKey = (p: TalentProblem): string => (p.kind === 'points' ? `points:${p.tree}` : `${p.kind}:${p.talent.id}`)

/** A talent's cell in its tree's grid. */
export interface TreeCell {
  talent: TalentInfo
  row: number
  column: number
}

/**
 * Where each talent of a tree goes in its grid, from 0 at the top left: where the game places it
 * (two in one place side by side), or, in data without places, four to a row in order.
 */
export function gridLayout(tree: TalentInfo[]): { cells: TreeCell[]; rows: number; columns: number } {
  const placed = tree.every((t) => t.row !== undefined && t.column !== undefined)
  const cells: TreeCell[] = []
  if (!placed) {
    tree.forEach((talent, i) => cells.push({ talent, row: Math.floor(i / 4), column: i % 4 }))
  } else {
    const top = Math.min(...tree.map((t) => t.row!))
    const left = Math.min(...tree.map((t) => t.column!))
    const taken = new Set<string>()
    for (const talent of tree) {
      const row = talent.row! - top
      let column = talent.column! - left
      while (taken.has(`${row},${column}`)) column++
      taken.add(`${row},${column}`)
      cells.push({ talent, row, column })
    }
  }
  return {
    cells,
    rows: cells.reduce((n, c) => Math.max(n, c.row + 1), 0),
    columns: cells.reduce((n, c) => Math.max(n, c.column + 1), 0),
  }
}
