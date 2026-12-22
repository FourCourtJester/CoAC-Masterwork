import { describe, expect, it } from 'vitest'
import type { ClassInfo, TalentInfo } from '../../coac-spellbook/schema/schema.ts'
import { TalentTree } from './talentTree.ts'
import { talentEffects } from './talents.ts'

const rank = (n: number) => Array.from({ length: n }, (_, i) => ({ spell: i + 1, text: '', effects: [] }))
const talent = (t: Partial<TalentInfo> & { id: number }): TalentInfo => ({ name: `T${t.id}`, ranks: rank(1), ...t }) as TalentInfo

const cls = {
  id: 12,
  name: 'Barbarian',
  talentPoints: { class: 6, spec: 5 },
  talents: [
    // Class tree: top row, then a row unlocking after 3 points.
    talent({ id: 1, cost: 1, ranks: rank(3) }),
    talent({ id: 2, cost: 2 }),
    talent({ id: 3, cost: 1, unlock: 3, requires: [1] }),
    // The spec's signature, in the class tree.
    talent({ id: 4, cost: 1, signature: [7] }),
    // Spec tree: its identity passive, a bought talent, and one granted once that is learned.
    talent({ id: 10, spec: 7, automatic: true, ranks: [{ spell: 10, text: '', effects: [{ target: 'strength', value: 5 }] }] }),
    talent({ id: 11, spec: 7, cost: 2, ranks: rank(2) }),
    talent({ id: 12, spec: 7, automatic: true, requires: [11], ranks: [{ spell: 12, text: '', effects: [{ target: 'agility', value: 3 }] }] }),
    talent({ id: 13, spec: 7, cost: 1, unlock: 4 }),
    // Another spec's.
    talent({ id: 20, spec: 8, cost: 1 }),
  ],
} as unknown as ClassInfo
const byId = (id: number) => cls.talents!.find((t) => t.id === id)!

describe('the talent trees', () => {
  it('learns the signature with the spec, out of the class points, and grants the spec passive', () => {
    const tree = new TalentTree(cls, 7, {})
    expect(tree.rank(byId(4))).toBe(1)
    expect(tree.spent('class')).toBe(1)
    expect(tree.rank(byId(10))).toBe(1)
    expect(tree.rank(byId(12))).toBe(0)
    expect(tree.removeBlock(byId(4))).toEqual({ kind: 'signature' })
    // Another spec's signature is bought like any talent.
    expect(new TalentTree(cls, 8, {}).rank(byId(4))).toBe(0)
  })

  it('grants a talent once what it needs is learned', () => {
    expect(new TalentTree(cls, 7, { 11: 1 }).rank(byId(12))).toBe(1)
    expect(talentEffects(cls, 7, {}).map((e) => e.target)).toEqual(['strength'])
    expect(talentEffects(cls, 7, { 11: 1 }).map((e) => e.target)).toEqual(['strength', 'agility'])
  })

  it('locks a row until enough points are spent in the tree, on talents above it', () => {
    const tree = new TalentTree(cls, 7, { 1: 1 })
    // 1 point in Talent 1 and 1 in the signature: one more to go.
    expect(tree.addBlock(byId(3))).toEqual({ kind: 'unlock', missing: 1 })
    expect(new TalentTree(cls, 7, { 1: 2 }).addBlock(byId(3))).toBeUndefined()
    // Points in the spec tree don't unlock the class tree's rows.
    expect(new TalentTree(cls, 7, { 11: 2 }).missingToUnlock(byId(3))).toBe(2)
  })

  it('opens a row past a gate’s first only once the row above has a point in it', () => {
    const gated = {
      ...cls,
      talents: [
        talent({ id: 1, cost: 1, row: 0, ranks: rank(3) }),
        talent({ id: 2, cost: 1, row: 1, unlock: 2, ranks: rank(2) }),
        talent({ id: 3, cost: 1, row: 2, unlock: 2 }),
      ],
    } as unknown as ClassInfo
    const t3 = gated.talents![2]!
    expect(new TalentTree(gated, undefined, { 1: 2 }).addBlock(t3)).toEqual({ kind: 'row' })
    expect(new TalentTree(gated, undefined, { 1: 2, 2: 1 }).addBlock(t3)).toBeUndefined()
    // Giving back the row above's last point would leave the row below open without it.
    const both = new TalentTree(gated, undefined, { 1: 2, 2: 1, 3: 1 })
    expect(both.removeBlock(gated.talents![1]!)).toEqual({ kind: 'needed', names: ['T3'] })
    expect(new TalentTree(gated, undefined, { 1: 2, 3: 1 }).problems()).toEqual([{ kind: 'row', talent: t3 }])
  })

  it('needs what a talent requires learned first', () => {
    const tree = new TalentTree(cls, 7, { 2: 1 })
    expect(tree.addBlock(byId(3))).toEqual({ kind: 'requires', names: ['T1'] })
  })

  it('stops at the points the tree has and at the top rank', () => {
    const tree = new TalentTree(cls, 7, { 1: 3, 2: 1 })
    expect(tree.spent('class')).toBe(6)
    expect(tree.addBlock(byId(3))).toEqual({ kind: 'points' })
    expect(tree.addBlock(byId(1))).toEqual({ kind: 'max' })
    expect(tree.addBlock(byId(10))).toEqual({ kind: 'granted' })
  })

  it('keeps a talent another needs: to unlock its row or as its requirement', () => {
    const tree = new TalentTree(cls, 7, { 1: 2, 3: 1 })
    expect(tree.removeBlock(byId(1))).toEqual({ kind: 'needed', names: ['T3'] })
    expect(new TalentTree(cls, 7, { 1: 3, 3: 1 }).removeBlock(byId(1))).toBeUndefined()
    // The spec tree: Talent 13 unlocks after 4 points, Talent 11's.
    expect(new TalentTree(cls, 7, { 11: 2, 13: 1 }).removeBlock(byId(11))).toEqual({ kind: 'needed', names: ['T13'] })
  })

  it('says what a saved build breaks without dropping it', () => {
    const tree = new TalentTree(cls, 7, { 3: 1, 1: 3, 2: 1 })
    // 3 + 2 + 1 + the signature: 7 of 6 points.
    expect(tree.problems()).toEqual([{ kind: 'points', tree: 'class', spent: 7, points: 6 }])
    const broken = new TalentTree(cls, 7, { 3: 1 })
    expect(broken.problems().map((p) => p.kind)).toEqual(['requires', 'unlock'])
    // Giving back a rank that breaks nothing new is fine.
    expect(new TalentTree(cls, 7, { 3: 1, 11: 1 }).removeBlock(byId(11))).toBeUndefined()
  })

  it('resets a tree, keeping the signature', () => {
    const tree = new TalentTree(cls, 7, { 1: 2, 11: 1, 5: 1 })
    expect(tree.reset('class')).toEqual({ 11: 1, 5: 1 })
    expect(new TalentTree(cls, 7, tree.reset('class')).rank(byId(4))).toBe(1)
    // A buff switched on or a debuff kept up goes with its talent.
    expect(new TalentTree(cls, 7, { 1: 2, '1b': 1, '1d': 1, 11: 1, '11b': 1 }).reset('class')).toEqual({ 11: 1, '11b': 1 })
  })
})

describe('a talent a line leads to', () => {
  const lines = {
    id: 12,
    name: 'Barbarian',
    talentPoints: { class: 6, spec: 0 },
    talents: [
      talent({ id: 1, cost: 1, row: 0, column: 0 }),
      talent({ id: 2, cost: 1, row: 0, column: 2 }),
      // A choice below Talent 1, and one Talents 1 and 2 both lead to.
      talent({ id: 3, cost: 1, row: 1, column: 0, connects: [1] }),
      talent({ id: 4, cost: 1, row: 1, column: 0, connects: [1] }),
      talent({ id: 5, cost: 1, row: 1, column: 1, connects: [1, 2] }),
      // Below the choice: either of it leads on.
      talent({ id: 6, cost: 1, row: 2, column: 0, connects: [3] }),
    ],
  } as unknown as ClassInfo
  const t = (id: number) => lines.talents!.find((x) => x.id === id)!

  it('needs a talent leading to it learned first', () => {
    const none = new TalentTree(lines, undefined, {})
    expect(none.addBlock(t(1))).toBeUndefined()
    expect(none.addBlock(t(3))).toEqual({ kind: 'parent', names: ['T1'] })
    expect(none.chooseBlock(t(4))).toEqual({ kind: 'parent', names: ['T1'] })
    expect(none.addBlock(t(5))).toEqual({ kind: 'parent', names: ['T1', 'T2'] })
    const two = new TalentTree(lines, undefined, { 2: 1 })
    expect(two.addBlock(t(5))).toBeUndefined()
    expect(two.addBlock(t(3))).toEqual({ kind: 'parent', names: ['T1'] })
    // Either talent of a choice leads on from it.
    expect(new TalentTree(lines, undefined, { 1: 1, 4: 1 }).addBlock(t(6))).toBeUndefined()
  })

  it('keeps the only talent leading to a learned one', () => {
    expect(new TalentTree(lines, undefined, { 1: 1, 3: 1 }).removeBlock(t(1))).toEqual({ kind: 'needed', names: ['T3'] })
    expect(new TalentTree(lines, undefined, { 1: 1, 2: 1, 5: 1 }).removeBlock(t(1))).toBeUndefined()
    expect(new TalentTree(lines, undefined, { 3: 1 }).problems()).toEqual([{ kind: 'parent', talent: t(3), names: ['T1'] }])
  })
})

describe('a choice: two talents in one spot', () => {
  const pair = {
    id: 12,
    name: 'Barbarian',
    talentPoints: { class: 4, spec: 0 },
    talents: [
      talent({ id: 1, cost: 1, row: 0, column: 0 }),
      talent({ id: 2, cost: 1, row: 0, column: 0 }),
      talent({ id: 3, cost: 1, row: 0, column: 1, ranks: rank(2) }),
      // The next row, unlocking after 1 point spent on the top row.
      talent({ id: 4, cost: 1, row: 1, column: 0, unlock: 1 }),
    ],
  } as unknown as ClassInfo
  const t = (id: number) => pair.talents!.find((x) => x.id === id)!

  it('learns one of the two, not both', () => {
    const tree = new TalentTree(pair, undefined, { 1: 1 })
    expect(tree.partner(t(1))).toBe(t(2))
    expect(tree.partner(t(3))).toBeUndefined()
    expect(tree.addBlock(t(2))).toEqual({ kind: 'chosen', name: 'T1' })
    expect(tree.chooseBlock(t(2))).toBeUndefined()
    expect(tree.choose(t(2))).toEqual({ 2: 1 })
    expect(tree.chooseBlock(t(1))).toEqual({ kind: 'max' })
  })

  it('swaps one for the other even when a row needs its point', () => {
    const tree = new TalentTree(pair, undefined, { 1: 1, 4: 1 })
    expect(tree.removeBlock(t(1))).toEqual({ kind: 'needed', names: ['T4'] })
    expect(tree.chooseBlock(t(2))).toBeUndefined()
    expect(new TalentTree(pair, undefined, tree.choose(t(2))).problems()).toEqual([])
  })

  it('says a saved build with both breaks the rules', () => {
    expect(new TalentTree(pair, undefined, { 1: 1, 2: 1 }).problems()).toEqual([{ kind: 'choice', talent: t(1), other: t(2) }])
  })
})

describe('gridLayout', () => {
  it('places talents where the game does, from the top left, a choice in one cell', async () => {
    const { gridLayout } = await import('./talentTree.ts')
    const { cells, rows, columns } = gridLayout([
      talent({ id: 1, row: 1, column: 2 }),
      talent({ id: 2, row: 1, column: 2 }),
      talent({ id: 3, row: 3, column: 1 }),
    ])
    expect(cells.map((c) => [c.talent.id, c.choice?.id, c.row, c.column])).toEqual([
      [1, 2, 0, 1],
      [3, undefined, 2, 0],
    ])
    expect([rows, columns]).toEqual([3, 2])
  })

  it('puts a granted talent beside a talent in its spot', async () => {
    const { gridLayout } = await import('./talentTree.ts')
    const { cells } = gridLayout([talent({ id: 1, row: 0, column: 0 }), talent({ id: 2, row: 0, column: 0, automatic: true })])
    expect(cells.map((c) => [c.talent.id, c.choice?.id, c.column])).toEqual([
      [1, undefined, 0],
      [2, undefined, 1],
    ])
  })

  it('lays out data without places four to a row', async () => {
    const { gridLayout } = await import('./talentTree.ts')
    const { cells } = gridLayout([1, 2, 3, 4, 5].map((id) => talent({ id })))
    expect(cells.map((c) => [c.row, c.column])).toEqual([[0, 0], [0, 1], [0, 2], [0, 3], [1, 0]])
  })
})

describe('treeLinks', () => {
  it('links each talent to the talents in reach in the next row down with one', async () => {
    const { gridLayout, treeLinks } = await import('./talentTree.ts')
    const { cells } = gridLayout([
      talent({ id: 1, row: 0, column: 4 }),
      talent({ id: 2, row: 1, column: 3 }),
      talent({ id: 3, row: 1, column: 5 }),
      talent({ id: 4, row: 1, column: 8 }),
      talent({ id: 5, row: 3, column: 8 }),
      talent({ id: 6, row: 4, column: 6 }),
    ])
    expect(treeLinks(cells).map(([a, b]) => [a.talent.id, b.talent.id])).toEqual([
      [1, 2],
      [1, 3],
      [3, 6],
      [4, 5],
      [5, 6],
    ])
  })
})

describe('treeLinks from the game', () => {
  it("draws the game's lines, a choice's from either option, each pair once", async () => {
    const { gridLayout, treeLinks } = await import('./talentTree.ts')
    const { cells } = gridLayout([
      talent({ id: 1, row: 0, column: 4 }),
      talent({ id: 2, row: 0, column: 6 }),
      // A choice: its options share a cell, and either one's lines are the cell's.
      talent({ id: 3, row: 1, column: 4, connects: [1] }),
      talent({ id: 4, row: 1, column: 4, connects: [1, 2] }),
      // Far from what it connects to, and naming itself and a talent not in the tree.
      talent({ id: 5, row: 4, column: 0, connects: [2, 5, 77] }),
      talent({ id: 6, row: 4, column: 2, connects: [5] }),
      talent({ id: 7, row: 4, column: 4 }),
    ])
    expect(treeLinks(cells).map(([a, b]) => [a.talent.id, b.talent.id])).toEqual([
      [1, 3],
      [2, 3],
      [2, 5],
      [5, 6],
    ])
  })
})

describe('specTrack', () => {
  it('takes the last column out of the grid when the spec grants all of it', async () => {
    const { specTrack } = await import('./talentTree.ts')
    const { grid, track } = specTrack([
      talent({ id: 1, row: 0, column: 4 }),
      talent({ id: 2, row: 0, column: 10, automatic: true }),
      talent({ id: 3, row: 2, column: 10, automatic: true }),
    ])
    expect([grid.map((t) => t.id), track.map((t) => t.id)]).toEqual([[1], [2, 3]])
  })

  it('leaves a last column with a talent to buy in the grid', async () => {
    const { specTrack } = await import('./talentTree.ts')
    const tree = [talent({ id: 1, row: 0, column: 4 }), talent({ id: 2, row: 0, column: 10 })]
    expect(specTrack(tree)).toEqual({ grid: tree, track: [] })
  })
})
