/**
 * The talent trees' rules, as CoAC's server checks a build (src/server/coa/AscensionCoATalentState.cpp):
 * each tree has its points (the class tree's, and the active spec's), a talent unlocks once enough
 * points are spent in its tree on talents that unlock sooner, and needs what it `requires` learned
 * first. Past a gate's first row, as the game's talent window has it, a row also needs a point spent
 * in the row above, and a talent a line joins to talents above it needs one of them learned. The spec's signature talent comes with the spec at rank 1, out of the class tree's points.
 * Two talents the game draws in one spot are a choice: a character learns one of them, not both.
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
 * The talents a tree draws two to a spot, each paired with the other: the player learns one of a
 * pair, as the game's talent window lets them.
 */
export function choicePairs(tree: TalentInfo[]): Map<number, TalentInfo> {
  const spots = new Map<string, TalentInfo[]>()
  for (const t of tree) {
    if (!isBought(t) || t.row === undefined || t.column === undefined) continue
    const key = `${t.row},${t.column}`
    spots.set(key, [...(spots.get(key) ?? []), t])
  }
  const pairs = new Map<number, TalentInfo>()
  for (const spot of spots.values()) {
    if (spot.length !== 2) continue
    const [a, b] = spot as [TalentInfo, TalentInfo]
    pairs.set(a.id, b)
    pairs.set(b.id, a)
  }
  return pairs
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
  | { kind: 'row' }
  | { kind: 'requires'; names: string[] }
  | { kind: 'parent'; names: string[] }
  | { kind: 'granted' }
  | { kind: 'signature' }
  | { kind: 'needed'; names: string[] }
  | { kind: 'chosen'; name: string }

/** A rule a saved build breaks: too many points in a tree, or a talent locked or missing what it needs. */
export type TalentProblem =
  | { kind: 'points'; tree: 'class' | 'spec'; spent: number; points: number }
  | { kind: 'unlock'; talent: TalentInfo; missing: number }
  | { kind: 'row'; talent: TalentInfo }
  | { kind: 'requires'; talent: TalentInfo; names: string[] }
  | { kind: 'parent'; talent: TalentInfo; names: string[] }
  | { kind: 'choice'; talent: TalentInfo; other: TalentInfo }

/** The talent trees of a class and spec, with the character's ranks and the rules on changing them. */
export class TalentTree {
  readonly classTree: TalentInfo[]
  readonly specTree: TalentInfo[]
  readonly points: { class: number; spec: number }
  readonly ranks: Map<number, number>
  private readonly byId: Map<number, TalentInfo>
  private readonly pairs: Map<number, TalentInfo>

  constructor(
    private readonly cls: ClassInfo | undefined,
    private readonly specId: number | undefined,
    private readonly choices: TalentChoices,
  ) {
    ;({ classTree: this.classTree, specTree: this.specTree } = trees(cls, specId))
    this.points = talentPoints(cls)
    this.ranks = learnedRanks(cls, specId, choices)
    this.byId = new Map([...this.classTree, ...this.specTree].map((t) => [t.id, t]))
    this.pairs = new Map([...choicePairs(this.classTree), ...choicePairs(this.specTree)])
  }

  /** The talent drawn in the same spot, learned instead of this one; undefined when it has none. */
  partner(t: TalentInfo): TalentInfo | undefined {
    return this.pairs.get(t.id)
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

  /**
   * Whether the talent's row still needs a point in the row above: a row behind a gate that isn't
   * the gate's first (rows 6 to 8, and 10) opens only once the row above has one spent in it.
   */
  missingRowAbove(t: TalentInfo, ranks = this.ranks): boolean {
    if (!t.unlock || t.row === undefined) return false
    const tree = this.treeOf(t).tree
    const above = tree.filter((o) => o.row === t.row! - 1 && isBought(o))
    if (!above.some((o) => o.unlock === t.unlock)) return false
    return !above.some((o) => (ranks.get(o.id) ?? 0) > 0)
  }

  /** The names of what a talent needs that isn't learned. */
  missingRequired(t: TalentInfo, ranks = this.ranks): string[] {
    return (t.requires ?? []).filter((id) => !ranks.has(id)).map((id) => this.byId.get(id)?.name ?? `Talent ${id}`)
  }

  /**
   * The names of the talents above that a line joins the talent to (a choice's, from either of its
   * pair), when none of them is learned; empty once one is, or for a tree's top talents. The game
   * opens a talent only once a talent leading to it is learned.
   */
  missingParent(t: TalentInfo, ranks = this.ranks): string[] {
    const ids = new Set([t, this.partner(t)].flatMap((o) => o?.connects ?? []))
    const parents = [...ids].flatMap((id) => this.byId.get(id) ?? [])
    const learned = (p: TalentInfo) => ranks.has(p.id) || (this.partner(p) !== undefined && ranks.has(this.partner(p)!.id))
    if (!parents.length || parents.some(learned)) return []
    return [...new Set(parents.map((p) => p.name))]
  }

  /** Why the talent can't take another rank, or undefined when it can. */
  addBlock(t: TalentInfo): TalentBlock | undefined {
    if (!isBought(t)) return { kind: 'granted' }
    const rank = this.rank(t)
    if (rank >= t.ranks.length) return { kind: 'max' }
    const other = this.partner(t)
    if (other && this.rank(other) > 0) return { kind: 'chosen', name: other.name }
    const names = this.missingRequired(t)
    if (names.length) return { kind: 'requires', names }
    const parents = this.missingParent(t)
    if (parents.length) return { kind: 'parent', names: parents }
    const missing = this.missingToUnlock(t)
    if (missing) return { kind: 'unlock', missing }
    if (this.missingRowAbove(t)) return { kind: 'row' }
    const { key, points } = this.treeOf(t)
    if (this.spent(key) + (t.cost ?? 0) > points) return { kind: 'points' }
    return undefined
  }

  /**
   * Why the talent can't give back a rank, or undefined when it can: it's granted, or the spec's
   * signature at rank 1, or another talent learned needs it (to unlock, as a requirement, or as the
   * one learned leading to it). A build that already breaks a rule may still give back a rank that
   * breaks nothing new.
   */
  removeBlock(t: TalentInfo): TalentBlock | undefined {
    if (!isBought(t)) return { kind: 'granted' }
    const rank = this.rank(t)
    if (rank <= 0) return { kind: 'max' }
    if (rank === 1 && isSignature(t, this.specId)) return { kind: 'signature' }
    const names = this.breaks({ ...this.choices, [t.id]: rank - 1 })
    return names.length ? { kind: 'needed', names } : undefined
  }

  /**
   * Why the talent can't be chosen over the other of its pair, or undefined when it can: the other
   * is given back and this one learned, so nothing may need the other that this one doesn't give.
   */
  chooseBlock(t: TalentInfo): TalentBlock | undefined {
    const other = this.partner(t)
    if (!other || !this.rank(other)) return this.addBlock(t)
    if (this.rank(t)) return { kind: 'max' }
    const block = new TalentTree(this.cls, this.specId, this.withRank(other, 0)).addBlock(t)
    if (block) return block
    const names = this.breaks(this.choose(t))
    return names.length ? { kind: 'needed', names } : undefined
  }

  /** The talents that would break a rule with these choices and don't now. */
  private breaks(choices: TalentChoices): string[] {
    const before = new Set(this.problems().map(problemKey))
    const after = this.problems(learnedRanks(this.cls, this.specId, choices))
    return [...new Set(after.flatMap((p) => (p.kind !== 'points' && !before.has(problemKey(p)) ? [p.talent.name] : [])))]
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
      const parents = this.missingParent(t, ranks)
      if (parents.length) out.push({ kind: 'parent', talent: t, names: parents })
      const missing = this.missingToUnlock(t, ranks)
      if (missing) out.push({ kind: 'unlock', talent: t, missing })
      else if (this.missingRowAbove(t, ranks)) out.push({ kind: 'row', talent: t })
      const other = this.partner(t)
      if (other && ranks.has(other.id) && t.id < other.id) out.push({ kind: 'choice', talent: t, other })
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

  /** The choices with the talent learned in place of the other of its pair. */
  choose(t: TalentInfo): TalentChoices {
    const next: TalentChoices = { ...this.choices, [t.id]: Math.max(this.rank(t), 1) }
    const other = this.partner(t)
    if (other) delete next[other.id]
    return next
  }

  /**
   * The choices with nothing bought in one tree (the signature stays), and the buffs switched on and
   * debuffs kept up of what's given back going with it.
   */
  reset(key: 'class' | 'spec'): TalentChoices {
    const next = { ...this.choices }
    for (const t of key === 'class' ? this.classTree : this.specTree) {
      if (!isBought(t)) continue
      delete next[t.id]
      delete next[`${t.id}b`]
      delete next[`${t.id}d`]
    }
    return next
  }
}

const problemKey = (p: TalentProblem): string => (p.kind === 'points' ? `points:${p.tree}` : `${p.kind}:${p.talent.id}`)

/** A talent's cell in its tree's grid; a choice's cell holds both of its pair. */
export interface TreeCell {
  talent: TalentInfo
  /** The other talent of a choice, drawn in the same spot. */
  choice?: TalentInfo
  row: number
  column: number
}

/**
 * Where each talent of a tree goes in its grid, from 0 at the top left: where the game places it
 * (a choice's pair in one cell, any other two in one place side by side), or, in data without
 * places, four to a row in order.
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
    const pairs = choicePairs(tree)
    for (const talent of tree) {
      const first = cells.find((c) => c.talent.id === pairs.get(talent.id)?.id)
      if (first) {
        first.choice = talent
        continue
      }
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

/** How far across a branch reaches, in columns, from a talent to the talents under it. */
const BRANCH_REACH = 2

/**
 * The branches drawn down a tree, from each talent to the ones it opens: the game's own lines (each
 * talent's `connects`, a choice's from either option). Data without them guesses: each talent
 * links to the talents in the next row down with one in reach (two columns either side), so the
 * tree still fans out from its top.
 */
export function treeLinks(cells: TreeCell[]): [from: TreeCell, to: TreeCell][] {
  const talentsOf = (c: TreeCell) => (c.choice ? [c.talent, c.choice] : [c.talent])
  const links: [TreeCell, TreeCell][] = []
  if (cells.some((c) => talentsOf(c).some((t) => t.connects))) {
    const cellOf = new Map(cells.flatMap((c) => talentsOf(c).map((t) => [t.id, c] as const)))
    const drawn = new Set<string>()
    for (const to of cells) {
      for (const id of talentsOf(to).flatMap((t) => t.connects ?? [])) {
        const from = cellOf.get(id)
        if (!from || from === to) continue
        const key = [from.talent.id, to.talent.id].sort((a, b) => a - b).join('-')
        if (drawn.has(key)) continue
        drawn.add(key)
        links.push([from, to])
      }
    }
    return links
  }
  for (const from of cells) {
    const below = cells.filter((c) => c.row > from.row && Math.abs(c.column - from.column) <= BRANCH_REACH)
    const next = Math.min(...below.map((c) => c.row))
    for (const to of below) if (to.row === next) links.push([from, to])
  }
  return links
}

/**
 * A spec tree's last column, when nothing in it is bought: the spec's track (the passives it
 * grants as it levels, and a support's free picks), drawn in a strip under the trees rather than
 * in the grid. `grid` is the rest of the tree.
 */
export function specTrack(tree: TalentInfo[]): { grid: TalentInfo[]; track: TalentInfo[] } {
  const columns = tree.flatMap((t) => (t.column === undefined ? [] : [t.column]))
  if (columns.length < tree.length || columns.length === 0) return { grid: tree, track: [] }
  const last = Math.max(...columns)
  const track = tree.filter((t) => t.column === last)
  if (track.length === tree.length || track.some(isBought)) return { grid: tree, track: [] }
  return { grid: tree.filter((t) => t.column !== last), track }
}
