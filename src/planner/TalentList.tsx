import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { ClassBuff, ClassInfo, RaceTrait, TalentEffect, TalentInfo } from '../data/schema.ts'
import { GameText } from '../items/GameText.tsx'
import { placeBeside } from '../items/HoverTooltip.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { gridLayout, isBought, isSignature, specTrack, TalentTree, treeLinks, type TalentBlock, type TalentProblem, type TreeCell } from './talentTree.ts'
import { useTreeBackgrounds } from './treeBackgrounds.ts'
import {
  activeClassBuffs,
  buffBoostsHad,
  buffKey,
  classBuffChoices,
  classBuffKey,
  debuffKey,
  hasDebuff,
  isConditionalEffect,
  setClassBuff,
  talentRanks,
  type TalentChoices,
  type TrackTier,
} from './talents.ts'

const NOT_COUNTED: Record<NonNullable<TalentEffect['notCounted']>, string> = {
  form: 'only in a form: switch it on under Conditionals',
  weapon: 'only with some weapons',
  school: 'only for one school of magic',
  active: 'a buff you cast: switch it on under Conditionals',
  proc: 'a buff when it procs: switch it on under Conditionals',
  healing: 'only for healing',
  unmodelled: "a bonus the planner doesn't work out",
}

/**
 * A talent's icon, as a share of its spot in the grid; the rest is the gap to the next. A spot is
 * `--cell` wide and tall (styles.css), sized so both trees fit their boxes across and down.
 */
const NODE_SHARE = 0.8
/** A line's arrowhead, in spots: how long, and how far out to each side. */
const ARROW_LENGTH = 0.2
const ARROW_WIDTH = 0.12

/**
 * How far from a talent's middle its edge is, in spots, toward the direction (ux, uy) a line comes
 * in from: a circle for a passive, a square for an ability, an octagon for a choice.
 */
function edgeOf(c: TreeCell, ux: number, uy: number): number {
  const half = NODE_SHARE / 2
  if (c.choice) {
    // Flat sides facing straight and diagonally out: off a side's middle by up to 22.5°.
    const angle = Math.atan2(Math.abs(uy), Math.abs(ux)) % (Math.PI / 4)
    return half / Math.cos(Math.min(angle, Math.PI / 4 - angle))
  }
  if (c.talent.ability) return half / Math.max(Math.abs(ux), Math.abs(uy))
  return half
}

/** Where a spot in the grid is, from 0 at the top left. */
const spotAt = (row: number, column: number): CSSProperties => ({
  left: `calc(var(--cell) * ${column})`,
  top: `calc(var(--cell) * ${row})`,
})

/** How far `n` spots reach: the last one's icon, not the gap after it. */
const span = (n: number) => `calc(var(--cell) * ${n - 1} + var(--node))`

/** Which trees show: both side by side, or one alone across the panel, larger. */
export type TreeView = 'both' | 'class' | 'spec'

interface Props {
  cls?: ClassInfo
  specId?: number
  /** Free choices (a support's buffs), one option per tier. */
  track: TrackTier[]
  /** The track's options that are buffs alone in their tier: switched on with the conditionals. */
  trackBuffs: TalentInfo[]
  /** The buffs the character casts, with the rank of each: off until switched on. */
  conditional: [TalentInfo, number][]
  /** The race's passives that change stats, for the class: always on. */
  racials: RaceTrait[]
  /** The character's class, for the track's title. */
  className?: string
  specName?: string
  raceName?: string
  /** Whether the data has talents at all. */
  available: boolean
  /** Which trees show (the Talents view). */
  trees?: TreeView
  choices: TalentChoices
  onChoices: (choices: TalentChoices) => void
}

/**
 * The class tree beside the spec's, as in the game: click a talent to learn a rank, right-click to
 * give one back, within each tree's points, its rows' locks and what each talent needs first. The
 * Stats view counts what's learned.
 */
export function TalentList({ cls, specId, track, className, specName, available, trees = 'both', choices, onChoices }: Props) {
  const background = useTreeBackgrounds()
  if (!available) {
    return (
      <p className="talent-empty">
        This data has no talents yet. They come from your game client: run the data update without <code>--no-client</code>, with
        the game closed.
      </p>
    )
  }
  const tree = new TalentTree(cls, specId, choices)
  const setRank = (talent: TalentInfo, rank: number) => {
    const next = tree.withRank(talent, rank)
    // A debuff the talent puts on the target starts out kept up, and goes with the talent.
    if (hasDebuff(talent)) {
      if (rank > 0 && !tree.rank(talent)) next[debuffKey(talent.id)] = 1
      if (rank === 0) delete next[debuffKey(talent.id)]
    }
    // A buff goes with its talent.
    if (rank === 0) delete next[buffKey(talent.id)]
    onChoices(next)
  }
  // A choice: the talent in place of the other of its pair, whose buff and debuff go with it.
  const choose = (talent: TalentInfo) => {
    const next = tree.choose(talent)
    const other = tree.partner(talent)
    if (other) {
      delete next[debuffKey(other.id)]
      delete next[buffKey(other.id)]
    }
    if (hasDebuff(talent) && !tree.rank(talent)) next[debuffKey(talent.id)] = 1
    onChoices(next)
  }
  // One option per tier: picking one clears the others; picking it again clears it.
  const pick = (tier: TrackTier, id: number) => {
    const next = { ...choices }
    const wasPicked = !!next[id]
    for (const o of tier.options) {
      delete next[o.id]
      delete next[debuffKey(o.id)]
      delete next[buffKey(o.id)]
    }
    if (!wasPicked) {
      next[id] = 1
      if (tier.options.some((o) => o.id === id && hasDebuff(o))) next[debuffKey(id)] = 1
    }
    onChoices(next)
  }
  const problems = tree.problems()
  const spec = specTrack(tree.specTree)
  const showClass = trees !== 'spec'
  const showSpec = trees !== 'class'
  // The trees shown, their spots all the same size: as many as the wider has across, and the
  // taller has down.
  const grids = [...(showClass ? [gridLayout(tree.classTree)] : []), ...(showSpec ? [gridLayout(spec.grid)] : [])]
  const columns = Math.max(...grids.map((g) => g.columns), 1)
  const rows = Math.max(...grids.map((g) => g.rows), 1)
  const sizes = { '--cols': columns, '--rows': rows, '--node-share': NODE_SHARE }
  return (
    <div className="talent-trees">
      {problems.length > 0 && <TalentProblems problems={problems} />}
      <div className={`talent-fit${trees === 'both' ? '' : ` one-tree one-${trees}`}`} style={sizes as CSSProperties}>
      {showClass && (
        <TreeGrid
          title={className ?? 'Class'}
          which="class"
          background={cls && background(`class-${cls.id}`)}
          talents={tree.classTree}
          tree={tree}
          specId={specId}
          onRank={setRank}
          onChoose={choose}
          onReset={() => onChoices(tree.reset('class'))}
        />
      )}
      {!showSpec ? null : specName ? (
        <TreeGrid
          title={specName}
          which="spec"
          background={(specId !== undefined ? background(`spec-${specId}`) : undefined) ?? (cls && background(`class-${cls.id}`))}
          talents={spec.grid}
          tree={tree}
          specId={specId}
          onRank={setRank}
          onChoose={choose}
          onReset={() => onChoices(tree.reset('spec'))}
        />
      ) : (
        <p className="talent-empty">Choose a spec for the character (the pencil above) to see its talents.</p>
      )}
      {showSpec && specName && (spec.track.length > 0 || track.length > 0) && (
        <SpecTrack
          title={`${specName} track`}
          granted={spec.track}
          tiers={track}
          tree={tree}
          specId={specId}
          choices={choices}
          onPick={pick}
        />
      )}
      </div>
    </div>
  )
}

/**
 * What the character has that isn't always on, apart from the trees: its class's stances and long
 * buffs and the conditionals its talents give (switched on to count), the debuffs its talents put
 * on the target (counted while kept up), and its race's passives. The Stats view counts what's on;
 * item scores leave it out.
 */
export function ConditionalList({ cls, specId, track, trackBuffs, conditional, racials, raceName, choices, onChoices }: Props) {
  const tree = new TalentTree(cls, specId, choices)
  const setBuff = (talent: TalentInfo, up: boolean) => {
    const next = { ...choices }
    // A track's buff is picked with it, and drops the other options of its tier.
    if (trackBuffs.some((t) => t.id === talent.id)) {
      for (const o of trackBuffs.filter((t) => t.choiceGroup === talent.choiceGroup)) {
        delete next[o.id]
        delete next[buffKey(o.id)]
      }
      if (up) next[talent.id] = 1
    }
    if (up) next[buffKey(talent.id)] = 1
    else delete next[buffKey(talent.id)]
    onChoices(next)
  }
  const setDebuff = (id: number, up: boolean) => {
    const next = { ...choices }
    if (up) next[debuffKey(id)] = 1
    else delete next[debuffKey(id)]
    onChoices(next)
  }
  const picked = track.flatMap((tier) => tier.options.filter((t) => choices[t.id]))
  const debuffs = [
    ...[...tree.classTree, ...tree.specTree].filter((t) => tree.rank(t) > 0 && hasDebuff(t)),
    ...picked.filter(hasDebuff),
  ]
  const classBuffs = cls?.buffs ?? []
  if (!classBuffs.length && !conditional.length && !debuffs.length && !racials.length) {
    return (
      <p className="talent-empty">
        Nothing conditional yet: buffs the character casts, procs, forms and debuffs on the target show here once their talents are
        learned in Talents.
      </p>
    )
  }
  return (
    <div className="talent-trees">
      {classBuffs.length > 0 && (
        <ClassBuffs
          cls={cls!}
          specId={specId}
          choices={choices}
          onBuff={(buff, up) => onChoices(setClassBuff(cls, choices, buff, up))}
        />
      )}
      {!conditional.length && !debuffs.length && (
        <p className="talent-empty">Buffs, procs, forms and debuffs from your talents show here once they&apos;re learned in Talents.</p>
      )}
      {conditional.length > 0 && <ConditionalBuffs buffs={conditional} choices={choices} onBuff={setBuff} />}
      {debuffs.length > 0 && (
        <section className="talent-tree talent-wide">
          <h3>
            Debuffs on the target <span className="talent-track-hint">counted while kept up</span>
          </h3>
          <ul>
            {debuffs.map((t) => {
              const up = !!choices[debuffKey(t.id)]
              const id = `talent-${t.id}-debuff`
              const shown = t.ranks[Math.max(1, tree.rank(t)) - 1] ?? t.ranks[0]!
              return (
                <li key={t.id} className={`talent talent-static${up ? ' on' : ''}`}>
                  <label htmlFor={id} className="talent-icon">
                    <ItemIcon icon={t.icon} size="small" />
                  </label>
                  <div className="talent-body">
                    <div className="talent-head">
                      <label htmlFor={id} className="talent-name">
                        {t.name}
                      </label>
                      {t.ranks.length > 1 && <span className="talent-tag">Rank {tree.rank(t)}</span>}
                      <span className="talent-debuff">
                        <input id={id} type="checkbox" checked={up} onChange={(e) => setDebuff(t.id, e.target.checked)} />
                        <label htmlFor={id}>Kept up on the target</label>
                      </span>
                    </div>
                    <div className="talent-text">
                      <GameText text={shown.text} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {racials.length > 0 && <Racials title={raceName ? `${raceName} racials` : 'Racials'} racials={racials} />}
    </div>
  )
}

/** What a saved build breaks: kept as saved, and counted, until it's fixed. */
function TalentProblems({ problems }: { problems: TalentProblem[] }) {
  const line = (p: TalentProblem) =>
    p.kind === 'points'
      ? `${p.spent} of ${p.points} points spent in the ${p.tree} tree`
      : p.kind === 'unlock'
        ? `${p.talent.name}: its row needs ${plural(p.missing, 'more point')} in the tree`
        : p.kind === 'row'
          ? `${p.talent.name}: its row needs a point in the row above`
          : p.kind === 'choice'
            ? `${p.talent.name} and ${p.other.name} are a choice: keep one`
            : p.kind === 'parent'
              ? `${p.talent.name} needs ${p.names.join(' or ')} first`
              : `${p.talent.name} needs ${p.names.join(' and ')} first`
  return (
    <div className="talent-problems talent-wide" role="status">
      <strong>This build breaks the game&apos;s rules</strong> (saved before the full trees, or with other data). It still counts as
      saved; give back ranks to fix it:
      <ul>
        {problems.map((p, i) => (
          <li key={i}>{line(p)}</li>
        ))}
      </ul>
    </div>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Why a talent can't take a rank, or give one back, in words. */
function blockText(block: TalentBlock): string {
  switch (block.kind) {
    case 'max':
      return 'At its top rank'
    case 'points':
      return 'No points left in this tree'
    case 'unlock':
      return `Spend ${plural(block.missing, 'more point')} in this tree to unlock its row`
    case 'row':
      return 'Spend a point in the row above to unlock its row'
    case 'requires':
      return `Learn ${block.names.join(' and ')} first`
    case 'parent':
      return `Learn ${block.names.join(' or ')} first`
    case 'granted':
      return 'Granted, not bought'
    case 'signature':
      return 'Comes with the spec'
    case 'needed':
      return `${block.names.join(' and ')} ${block.names.length === 1 ? 'needs' : 'need'} it`
    case 'chosen':
      return `${block.name} is chosen in its place`
  }
}

/** How a talent's icon looks: learned, able to take a rank, locked or granted. */
function nodeState(t: TalentInfo, tree: TalentTree): string {
  const rank = tree.rank(t)
  if (!isBought(t)) return rank > 0 ? 'granted' : 'locked'
  if (rank >= t.ranks.length) return 'maxed'
  const block = tree.partner(t) ? tree.chooseBlock(t) : tree.addBlock(t)
  if (rank > 0) return block?.kind === 'points' ? 'learned' : 'learned open'
  return block ? 'locked' : 'open'
}

/**
 * One tree as a grid of icons where the game places them, each with its rank: learned in gold,
 * one that can take a rank in green, locked ones dimmed. A choice shows both of its talents' icons
 * halved until one is chosen; a click opens the two to pick from. Lines run from a talent to what
 * needs it. The first row still locked behind each gate shows how many more points it needs.
 */
function TreeGrid({
  title,
  which,
  background,
  talents,
  tree,
  specId,
  onRank,
  onChoose,
  onReset,
}: {
  title: string
  which: 'class' | 'spec'
  /** The tree's background from the game, if the data has it. */
  background?: string | undefined
  talents: TalentInfo[]
  tree: TalentTree
  specId: number | undefined
  onRank: (talent: TalentInfo, rank: number) => void
  onChoose: (talent: TalentInfo) => void
  onReset: () => void
}) {
  // The talent whose tooltip is up, and where it is on screen; `pair` for a choice not yet made.
  const [tip, setTip] = useState<{ id: number; rect: DOMRect; pair?: boolean }>()
  // The choice whose two talents are open to pick from, by its first talent, and its icon.
  const [menu, setMenu] = useState<{ id: number; node: HTMLElement; hover?: boolean }>()
  const { cells, rows, columns } = gridLayout(talents)
  const spent = tree.spent(which)
  const points = tree.points[which]
  const byId = new Map(cells.flatMap((c) => [c.talent, ...(c.choice ? [c.choice] : [])].map((t) => [t.id, c] as const)))
  const talentById = new Map(talents.map((t) => [t.id, t]))
  // The points each row unlocks after: the least of its bought talents'. Only the first row of
  // each gate is marked (rows 5 and 9), as in the game.
  const rowUnlock = new Map<number, TalentInfo>()
  for (const c of cells) {
    if (!c.talent.unlock || !isBought(c.talent)) continue
    const least = rowUnlock.get(c.row)
    if (!least || c.talent.unlock < least.unlock!) rowUnlock.set(c.row, c.talent)
  }
  // The branches down the tree, lit from a talent once it's learned.
  const links = treeLinks(cells)
  const learnedIn = (c: TreeCell) => tree.rank(c.talent) > 0 || (!!c.choice && tree.rank(c.choice) > 0)
  // In spots: the SVG's units are spots, scaled with them.
  const center = (c: { row: number; column: number }) => ({ x: c.column + NODE_SHARE / 2, y: c.row + NODE_SHARE / 2 })
  // A line as the game draws one: dark under a coloured line, with an arrowhead at the edge of the
  // talent it opens, pointing in. It runs between the icons' edges, not through a dimmed one.
  const drawLink = (key: string, from: TreeCell, to: TreeCell, met: boolean) => {
    const a = center(from)
    const b = center(to)
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length]
    const out = edgeOf(from, ux, uy)
    const start = { x: a.x + ux * out, y: a.y + uy * out }
    const tip = edgeOf(to, ux, uy)
    const at = { x: b.x - ux * tip, y: b.y - uy * tip }
    const back = { x: at.x - ux * ARROW_LENGTH, y: at.y - uy * ARROW_LENGTH }
    const arrow = [at, { x: back.x - uy * ARROW_WIDTH, y: back.y + ux * ARROW_WIDTH }, { x: back.x + uy * ARROW_WIDTH, y: back.y - ux * ARROW_WIDTH }]
    return (
      <g key={key} className={met ? 'met' : undefined}>
        <line className="under" x1={start.x} y1={start.y} x2={back.x} y2={back.y} />
        <line x1={start.x} y1={start.y} x2={back.x} y2={back.y} />
        <polygon points={arrow.map((p) => `${p.x},${p.y}`).join(' ')} />
      </g>
    )
  }
  const shown = tip && talentById.get(tip.id)
  const menuCell = menu && byId.get(menu.id)
  const bought = talents.some((t) => isBought(t) && tree.rank(t) > 0 && !(isSignature(t, specId) && tree.rank(t) === 1))
  const add = (t: TalentInfo) => {
    if (!tree.addBlock(t)) onRank(t, tree.rank(t) + 1)
  }
  const remove = (t: TalentInfo, e?: MouseEvent) => {
    e?.preventDefault()
    if (!tree.removeBlock(t)) onRank(t, tree.rank(t) - 1)
  }
  const showTip = (t: TalentInfo, el: Element, pair = false) => setTip({ id: t.id, rect: el.getBoundingClientRect(), pair })
  const pick = (t: TalentInfo) => {
    if (!tree.rank(t) && !tree.chooseBlock(t)) onChoose(t)
    menu?.node.focus()
    setMenu(undefined)
    setTip(undefined)
  }
  // A scroll moves the talent from under its tooltip; a tap elsewhere (on a touch screen) puts it away.
  useDismiss(!!tip, () => setTip(undefined), '.talent-node, .talent-choice-menu')
  // The open choice closes on a scroll, a tap away from it, or Escape (back to its icon).
  useDismiss(!!menu, () => setMenu(undefined), '.talent-choice-menu, .talent-node.talent-octagon', () =>
    setMenu((cur) => {
      cur?.node.focus()
      return undefined
    }),
  )
  return (
    <section
      className={`talent-tree talent-grid-tree talent-grid-${which}${background ? ' has-background' : ''}`}
      style={background ? ({ '--tree-background': `url("${background}")` } as CSSProperties) : undefined}
    >
      <h3 className="talent-grid-head">
        <span>{title}</span>
        <span className={`talent-points${spent > points ? ' over' : ''}`}>
          {spent} / {points} points
        </span>
        {bought && (
          <button type="button" className="link-button" onClick={onReset}>
            Reset
          </button>
        )}
      </h3>
      {talents.length === 0 ? (
        <p className="talent-empty">No talents in this tree at this level.</p>
      ) : (
        <>
          <div className="talent-grid-scroll">
            <div className="talent-grid-rows" style={{ height: span(rows) }}>
              {[...rowUnlock].map(([row, least]) => {
                const missing = tree.missingToUnlock(least)
                return (
                  missing > 0 &&
                  rowUnlock.get(row - 1)?.unlock !== least.unlock && (
                    <span
                      key={row}
                      className="talent-row-lock"
                      style={{ top: `calc(var(--cell) * ${row} + var(--node) / 2)` }}
                      data-tip={`This row unlocks after ${plural(least.unlock!, 'point')} spent in the tree on the rows above: ${missing} more to go. Each row after it also needs a point in the row above.`}
                    >
                      {missing}
                    </span>
                  )
                )
              })}
            </div>
            <div
              className="talent-grid"
              style={{ width: span(columns), height: span(rows) }}
              onMouseLeave={() => setTip(undefined)}
            >
              <svg className="talent-links" viewBox={`0 0 ${columns - 1 + NODE_SHARE} ${rows - 1 + NODE_SHARE}`} aria-hidden="true">
                {links.map(([from, to]) => drawLink(`${from.talent.id}-${to.talent.id}`, from, to, learnedIn(from)))}
                {cells.flatMap((c) =>
                  [c.talent, ...(c.choice ? [c.choice] : [])].flatMap((to) =>
                    (to.requires ?? []).flatMap((id) => {
                      const from = byId.get(id)
                      // One in the other tree, or the track's passive the spec starts with, has no line.
                      if (!from || links.some(([a, b]) => (a === from && b === c) || (a === c && b === from))) return []
                      return [drawLink(`${id}-${to.id}`, from, c, tree.rank(talentById.get(id)!) > 0)]
                    }),
                  ),
                )}
              </svg>
              {cells.map((cell) => {
                const { talent: t, row, column } = cell
                if (cell.choice) {
                  return (
                    <ChoiceNode
                      key={t.id}
                      cell={cell}
                      tree={tree}
                      open={menu?.id === t.id}
                      onOpen={(node, hover) => {
                        setTip(undefined)
                        setMenu((cur) => nextMenu(cur, { id: t.id, node, hover }, hover))
                      }}
                      onLeave={(to) => setMenu((cur) => (cur?.id === t.id && cur.hover && !inChoiceMenu(to) ? undefined : cur))}
                      onRemove={remove}
                      onTip={showTip}
                      onTipEnd={() => setTip((cur) => (cur && byId.get(cur.id) === cell ? undefined : cur))}
                      tipId={tip?.id}
                    />
                  )
                }
                const rank = tree.rank(t)
                const state = nodeState(t, tree)
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`talent-node ${state}${t.ability ? ' ability' : ''}`}
                    style={spotAt(row, column)}
                    aria-label={`${t.name}, rank ${rank} of ${t.ranks.length}`}
                    aria-describedby={tip?.id === t.id ? `talent-tip-${t.id}` : undefined}
                    onClick={(e) => (e.shiftKey ? remove(t, e) : add(t))}
                    onContextMenu={(e) => remove(t, e)}
                    onMouseEnter={(e) => showTip(t, e.currentTarget)}
                    onFocus={(e) => {
                      if (e.currentTarget.matches(':focus-visible')) showTip(t, e.currentTarget)
                    }}
                    onBlur={() => setTip((cur) => (cur?.id === t.id ? undefined : cur))}
                  >
                    <ItemIcon icon={t.icon} size="medium" />
                    {isBought(t) && (
                      <span className="talent-node-rank">
                        {rank}/{t.ranks.length}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
          {menuCell?.choice && menu && (
            <ChoiceMenu
              talents={[menuCell.talent, menuCell.choice]}
              node={menu.node}
              chosen={(t) => tree.rank(t) > 0}
              blocked={(t) => !tree.rank(t) && !!tree.chooseBlock(t)}
              onPick={pick}
              onTip={showTip}
              onTipEnd={() => setTip(undefined)}
              hover={menu.hover}
              onLeave={() => setMenu((cur) => (cur?.hover ? undefined : cur))}
            />
          )}
          {shown && tip && !tip.pair && <TalentTooltip talent={shown} title={title} rect={tip.rect} tree={tree} specId={specId} />}
          {shown && tip?.pair && tree.partner(shown) && (
            <Floating rect={tip.rect} id={`talent-tip-${shown.id}`} watch={tree.ranks} className="talent-tooltip talent-choice-tooltip">
              <div className="talent-choice-head">A choice: click to pick one</div>
              <TalentTipBody talent={shown} title={title} tree={tree} specId={specId} />
              <TalentTipBody talent={tree.partner(shown)!} title={title} tree={tree} specId={specId} />
            </Floating>
          )}
        </>
      )}
    </section>
  )
}

/**
 * A choice's icon: both talents' icons halved until one is chosen, then that one's. A click opens
 * the two to pick from; a right-click gives back the one chosen.
 */
function ChoiceNode({
  cell,
  tree,
  open,
  onOpen,
  onLeave,
  onRemove,
  onTip,
  onTipEnd,
  tipId,
}: {
  cell: TreeCell
  tree: TalentTree
  open: boolean
  /** Opens its talents: on a hover, until the pointer leaves them; on a click, until put away. */
  onOpen: (node: HTMLElement, hover: boolean) => void
  /** The pointer left its icon, for `to`. */
  onLeave: (to: EventTarget | null) => void
  onRemove: (t: TalentInfo, e?: MouseEvent) => void
  onTip: (t: TalentInfo, el: Element, pair?: boolean) => void
  onTipEnd: () => void
  tipId: number | undefined
}) {
  const pair = [cell.talent, cell.choice!] as const
  const chosen = pair.find((t) => tree.rank(t) > 0)
  const shown = chosen ?? cell.talent
  const state = chosen ? nodeState(chosen, tree) : pair.some((t) => !tree.chooseBlock(t)) ? 'open' : 'locked'
  const tip = (el: Element) => (chosen ? onTip(chosen, el) : onTip(cell.talent, el, true))
  return (
    <button
      type="button"
      className={`talent-node talent-octagon ${state}${open ? ' picking' : ''}`}
      style={spotAt(cell.row, cell.column)}
      aria-label={`Choice of ${pair[0].name} or ${pair[1].name}${chosen ? `, ${chosen.name} chosen` : ''}`}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-describedby={tipId !== undefined && pair.some((t) => t.id === tipId) ? `talent-tip-${tipId}` : undefined}
      onClick={(e) => (e.shiftKey && chosen ? onRemove(chosen, e) : onOpen(e.currentTarget, false))}
      onContextMenu={(e) => (chosen ? onRemove(chosen, e) : e.preventDefault())}
      onMouseEnter={(e) => onOpen(e.currentTarget, true)}
      onMouseLeave={(e) => onLeave(e.relatedTarget)}
      onFocus={(e) => {
        if (!open && e.currentTarget.matches(':focus-visible')) tip(e.currentTarget)
      }}
      onBlur={onTipEnd}
    >
      {chosen ? (
        <ItemIcon icon={chosen.icon} size="medium" />
      ) : (
        <span className="talent-split" aria-hidden="true">
          {pair.map((t) => (
            <span key={t.id} className="talent-half">
              <ItemIcon icon={t.icon} size="medium" />
            </span>
          ))}
        </span>
      )}
      <span className="talent-choice-marks" aria-hidden="true" />
      <span className="talent-node-rank">
        {chosen ? tree.rank(chosen) : 0}/{shown.ranks.length}
      </span>
    </button>
  )
}

/** Whether the pointer moved onto a choice's open talents. */
const inChoiceMenu = (to: EventTarget | null) => to instanceof Element && !!to.closest('.talent-choice-menu')

/**
 * The choice open after a hover or click on a choice's icon: a hover opens it (or keeps it open); a
 * click keeps one a hover opened, and puts away one a click opened.
 */
function nextMenu<M extends { node: HTMLElement; hover?: boolean }>(cur: M | undefined, open: NoInfer<M>, hover: boolean): M | undefined {
  if (cur?.node !== open.node) return open
  if (hover) return cur
  return cur.hover ? { ...cur, hover: false } : undefined
}

/**
 * A choice's talents, as the game shows them: two round icons popping out over its octagon, each
 * with its tooltip. Click one to take it in place of the other.
 */
function ChoiceMenu({
  talents,
  node,
  chosen,
  blocked,
  onPick,
  onTip,
  onTipEnd,
  hover = false,
  onLeave,
}: {
  talents: readonly TalentInfo[]
  node: HTMLElement
  chosen: (t: TalentInfo) => boolean
  /** Whether it can't be taken (a chosen one never is). */
  blocked: (t: TalentInfo) => boolean
  onPick: (t: TalentInfo) => void
  onTip: (t: TalentInfo, el: Element) => void
  onTipEnd: () => void
  /** Opened by a hover: it closes once the pointer leaves it and the icon. */
  hover?: boolean
  onLeave?: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<CSSProperties>()
  useLayoutEffect(() => {
    if (!box.current) return
    const at = node.getBoundingClientRect()
    // Each a little bigger than the octagon, side by side over its top half.
    const size = Math.round(at.width * 1.1)
    box.current.style.setProperty('--choice-size', `${size}px`)
    const r = box.current.getBoundingClientRect()
    const left = Math.max(8, Math.min(at.left + at.width / 2 - r.width / 2, window.innerWidth - r.width - 8))
    const top = Math.max(8, at.top + at.height * 0.3 - r.height)
    setPosition({ left, top, '--choice-size': `${size}px` } as CSSProperties)
  }, [node])
  // A click or the keyboard starts on the talent chosen, or the first; a hover leaves the focus.
  useEffect(() => {
    if (!hover) box.current?.querySelector<HTMLElement>('[aria-checked="true"], [role="menuitemradio"]')?.focus()
  }, [hover])
  return createPortal(
    <div
      ref={box}
      className="talent-choice-menu"
      role="menu"
      aria-label="Choose one"
      style={position ?? { left: 0, top: 0, visibility: 'hidden' }}
      onMouseLeave={(e) => {
        onTipEnd()
        if (!(e.relatedTarget instanceof Node && node.contains(e.relatedTarget))) onLeave?.()
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const items = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])]
        const i = items.indexOf(document.activeElement as HTMLElement)
        items[(i + 1) % items.length]?.focus()
      }}
    >
      {talents.map((t) => {
        const on = chosen(t)
        const block = !on && blocked(t)
        return (
          <button
            key={t.id}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            aria-disabled={block}
            aria-label={t.name}
            aria-describedby={`talent-tip-${t.id}`}
            className={`talent-choice-option${on ? ' chosen' : ''}${block ? ' blocked' : ''}`}
            onClick={() => onPick(t)}
            onMouseEnter={(e) => onTip(t, e.currentTarget)}
            onFocus={(e) => onTip(t, e.currentTarget)}
          >
            <ItemIcon icon={t.icon} size="medium" />
          </button>
        )
      })}
    </div>,
    document.body,
  )
}

/**
 * Puts a pop-up away while `active`: on a scroll (what it's beside moves), a tap outside what
 * `inside` selects, and, given `escape`, the Escape key.
 */
function useDismiss(active: boolean, close: () => void, inside: string, escape?: () => void) {
  const latest = useRef({ close, escape })
  useLayoutEffect(() => {
    latest.current = { close, escape }
  })
  useEffect(() => {
    if (!active) return
    const hide = () => latest.current.close()
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element && e.target.closest(inside))) hide()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') latest.current.escape?.()
    }
    window.addEventListener('scroll', hide, true)
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('scroll', hide, true)
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('keydown', key)
    }
  }, [active, inside])
}

/** A spot on the spec's track: a passive it grants, or a tier of free picks. */
type TrackSpot = { row: number; talent: TalentInfo; tier?: undefined } | { row: number; tier: TrackTier; talent?: undefined }

/**
 * The spec's track, in a strip under both trees (the game draws it as the spec tree's last column):
 * the passives the spec grants as it levels, and a support's free picks, one of each pair. A
 * pair's icon shows both halved until one is picked; a click opens the two, a right-click clears
 * the pick.
 */
function SpecTrack({
  title,
  granted,
  tiers,
  tree,
  specId,
  choices,
  onPick,
}: {
  title: string
  granted: TalentInfo[]
  tiers: TrackTier[]
  tree: TalentTree
  specId: number | undefined
  choices: TalentChoices
  onPick: (tier: TrackTier, id: number) => void
}) {
  const [tip, setTip] = useState<{ id: number; rect: DOMRect; pair?: boolean }>()
  const [menu, setMenu] = useState<{ group: number; node: HTMLElement; hover?: boolean }>()
  useDismiss(!!tip, () => setTip(undefined), '.talent-node, .talent-choice-menu')
  useDismiss(!!menu, () => setMenu(undefined), '.talent-choice-menu, .talent-node.talent-octagon', () =>
    setMenu((cur) => {
      cur?.node.focus()
      return undefined
    }),
  )
  // In the game's order, top to bottom; tiers without a place after, by level.
  const spots: TrackSpot[] = [
    ...granted.map((talent) => ({ row: talent.row ?? 0, talent })),
    ...tiers.map((tier) => ({ row: tier.options[0]?.row ?? Number.MAX_SAFE_INTEGER, tier })),
  ].sort((a, b) => a.row - b.row)
  const tierOf = new Map(tiers.flatMap((tier) => tier.options.map((t) => [t.id, tier] as const)))
  const shown = tip && (granted.find((t) => t.id === tip.id) ?? tierOf.get(tip.id)?.options.find((t) => t.id === tip.id))
  const menuTier = menu && tiers.find((tier) => tier.group === menu.group)
  const showTip = (t: TalentInfo, el: Element, pair = false) => setTip({ id: t.id, rect: el.getBoundingClientRect(), pair })
  const pickedIn = (tier: TrackTier) => tier.options.find((t) => choices[t.id])
  // Granted, or its pick made: the arrow from one held spot to the next is lit.
  const held = (spot: TrackSpot) => (spot.talent ? tree.rank(spot.talent) > 0 : !!pickedIn(spot.tier))
  const spotItem = (spot: TrackSpot) => {
    if (spot.talent) {
      const t = spot.talent
      const rank = tree.rank(t)
      return (
        <li key={t.id} className="talent-track-spot">
          <span
            className={`talent-node ${rank > 0 ? 'granted' : 'locked'}${t.ability ? ' ability' : ''}`}
            tabIndex={0}
            role="img"
            aria-label={`${t.name}, ${rank > 0 ? 'granted' : 'not granted yet'}`}
            aria-describedby={tip?.id === t.id ? `talent-tip-${t.id}` : undefined}
            onMouseEnter={(e) => showTip(t, e.currentTarget)}
            onFocus={(e) => showTip(t, e.currentTarget)}
            onBlur={() => setTip((cur) => (cur?.id === t.id ? undefined : cur))}
          >
            <ItemIcon icon={t.icon} size="medium" />
          </span>
          <span className="talent-track-text">
            <span className="talent-track-name">{t.name}</span>
            <span className="talent-track-sub">{rank > 0 ? 'Granted' : 'Not granted yet'}</span>
          </span>
        </li>
      )
    }
    const tier = spot.tier
    const picked = pickedIn(tier)
    const open = menu?.group === tier.group
    const first = tier.options[0]!
    const tipOn = (el: Element) => (picked ? showTip(picked, el) : showTip(first, el, true))
    return (
      <li key={tier.group} className="talent-track-spot">
        <button
          type="button"
          className={`talent-node talent-octagon ${picked ? 'learned' : 'open'}${open ? ' picking' : ''}`}
          aria-label={`Pick ${tier.options.map((t) => t.name).join(' or ')}${picked ? `, ${picked.name} picked` : ''}`}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-describedby={tip && tierOf.get(tip.id) === tier ? `talent-tip-${tip.id}` : undefined}
          onClick={(e) => {
            if (e.shiftKey && picked) return onPick(tier, picked.id)
            const node = e.currentTarget
            setTip(undefined)
            setMenu((cur) => nextMenu(cur, { group: tier.group, node }, false))
          }}
          onContextMenu={(e) => {
            e.preventDefault()
            if (picked) onPick(tier, picked.id)
          }}
          onMouseEnter={(e) => {
            const node = e.currentTarget
            setTip(undefined)
            setMenu((cur) => nextMenu(cur, { group: tier.group, node, hover: true }, true))
          }}
          onMouseLeave={(e) => {
            const to = e.relatedTarget
            setMenu((cur) => (cur?.group === tier.group && cur.hover && !inChoiceMenu(to) ? undefined : cur))
          }}
          onFocus={(e) => {
            if (!open && e.currentTarget.matches(':focus-visible')) tipOn(e.currentTarget)
          }}
          onBlur={() => setTip((cur) => (cur && tierOf.get(cur.id) === tier ? undefined : cur))}
        >
          {picked ? (
            <ItemIcon icon={picked.icon} size="medium" />
          ) : (
            <span className="talent-split" aria-hidden="true">
              {tier.options.slice(0, 2).map((t) => (
                <span key={t.id} className="talent-half">
                  <ItemIcon icon={t.icon} size="medium" />
                </span>
              ))}
            </span>
          )}
          <span className="talent-choice-marks" aria-hidden="true" />
        </button>
        <span className="talent-track-text">
          <span className="talent-track-name">{picked ? picked.name : 'Pick one'}</span>
          <span className="talent-track-sub">{tier.level ? `Level ${tier.level}` : 'Free pick'}</span>
        </span>
      </li>
    )
  }
  return (
    <section className="talent-tree talent-wide talent-spec-track">
      <h3>
        {title}{' '}
        <span className="talent-track-hint">{tiers.length ? 'granted as you level; pick one of each pair' : 'granted as you level'}</span>
      </h3>
      <ol className="talent-track-spots" onMouseLeave={() => setTip(undefined)}>
        {spots.map((spot, i) => (
          <Fragment key={spot.talent ? spot.talent.id : `tier-${spot.tier.group}`}>
            {i > 0 && <li className={`talent-track-arrow${held(spots[i - 1]!) && held(spot) ? ' met' : ''}`} aria-hidden="true" />}
            {spotItem(spot)}
          </Fragment>
        ))}
      </ol>
      {menuTier && menu && (
        <ChoiceMenu
          talents={menuTier.options}
          node={menu.node}
          chosen={(t) => !!choices[t.id]}
          blocked={() => false}
          onPick={(t) => {
            if (!choices[t.id]) onPick(menuTier, t.id)
            menu.node.focus()
            setMenu(undefined)
            setTip(undefined)
          }}
          onTip={showTip}
          onTipEnd={() => setTip(undefined)}
          hover={menu.hover}
          onLeave={() => setMenu((cur) => (cur?.hover ? undefined : cur))}
        />
      )}
      {shown && tip && !tierOf.has(shown.id) && (
        <TalentTooltip talent={shown} title={title} rect={tip.rect} tree={tree} specId={specId} />
      )}
      {shown && tip && tierOf.has(shown.id) && (
        <Floating
          rect={tip.rect}
          id={`talent-tip-${shown.id}`}
          watch={choices}
          className={`talent-tooltip${tip.pair ? ' talent-choice-tooltip' : ''}`}
        >
          {tip.pair ? (
            <>
              <div className="talent-choice-head">A free pick: click to choose one</div>
              {tierOf.get(shown.id)!.options.map((t) => (
                <TrackTipBody key={t.id} talent={t} tier={tierOf.get(shown.id)!} choices={choices} />
              ))}
            </>
          ) : (
            <TrackTipBody talent={shown} tier={tierOf.get(shown.id)!} choices={choices} />
          )}
        </Floating>
      )}
    </section>
  )
}

/** What a free pick's tooltip says: no points, one of its tier. */
function TrackTipBody({ talent: t, tier, choices }: { talent: TalentInfo; tier: TrackTier; choices: TalentChoices }) {
  const shown = t.ranks[t.ranks.length - 1]!
  const reasons = [...new Set(shown.effects.flatMap((e) => (e.notCounted ? [NOT_COUNTED[e.notCounted]] : [])))]
  const counted = shown.effects.some((e) => !e.notCounted)
  const others = tier.options.filter((o) => o.id !== t.id)
  const picked = !!choices[t.id]
  return (
    <div className="tooltip">
      <div className="tooltip-name">{t.name}</div>
      {tier.level !== undefined && <div>Level {tier.level}</div>}
      <div className="tooltip-muted">A free pick: this or {others.map((o) => o.name).join(' or ')}</div>
      <div className="tooltip-desc tooltip-gap">
        <GameText text={shown.text} />
      </div>
      {reasons.length > 0 && (
        <div className="tooltip-muted tooltip-gap">
          {counted ? 'Partly counted: ' : 'Not counted: '}
          {reasons.join(', ')}
        </div>
      )}
      <div className="tooltip-gap">
        {picked ? (
          <div className="tooltip-green">Right-click to clear</div>
        ) : (
          <div className="tooltip-green">{others.some((o) => choices[o.id]) ? 'Click to choose it instead' : 'Click to choose'}</div>
        )}
      </div>
    </div>
  )
}

/** A box floating beside what it's about, kept on screen; placed again when `watch` changes. */
function Floating({
  rect,
  id,
  watch,
  className,
  children,
}: {
  rect: DOMRect
  id: string
  watch: unknown
  className: string
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  useLayoutEffect(() => {
    if (!box.current) return
    const r = box.current.getBoundingClientRect()
    setPosition(placeBeside(rect, 'right', { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight }))
  }, [rect, watch])
  return createPortal(
    <div
      ref={box}
      className={`hover-tooltip ${className}`}
      role="tooltip"
      id={id}
      style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  )
}

/**
 * A talent's tooltip, as in the game: its name and rank, what it needs (in red until met), what
 * the rank does and the next, and what a click does. It stays up while the talent is clicked, so
 * the rank in it changes as it's learned.
 */
function TalentTooltip({
  talent,
  title,
  rect,
  tree,
  specId,
}: {
  talent: TalentInfo
  /** The tree's name: "Requires 5 points in Barbarian talents". */
  title: string
  rect: DOMRect
  tree: TalentTree
  specId: number | undefined
}) {
  return (
    <Floating rect={rect} id={`talent-tip-${talent.id}`} watch={tree.rank(talent)} className="talent-tooltip">
      <TalentTipBody talent={talent} title={title} tree={tree} specId={specId} />
    </Floating>
  )
}

/** What a talent's tooltip says. */
function TalentTipBody({
  talent: t,
  title,
  tree,
  specId,
}: {
  talent: TalentInfo
  title: string
  tree: TalentTree
  specId: number | undefined
}) {
  const rank = tree.rank(t)
  const shown = t.ranks[Math.max(rank, 1) - 1]!
  const next = rank > 0 && rank < t.ranks.length ? t.ranks[rank] : undefined
  const reasons = [...new Set(shown.effects.flatMap((e) => (e.notCounted ? [NOT_COUNTED[e.notCounted]] : [])))]
  const counted = shown.effects.some((e) => !e.notCounted)
  const bought = isBought(t)
  const other = tree.partner(t)
  const addBlock = bought ? (other ? tree.chooseBlock(t) : tree.addBlock(t)) : undefined
  const removeBlock = bought && rank > 0 ? tree.removeBlock(t) : undefined
  const required = tree.missingRequired(t)
  const parents = bought && rank === 0 ? tree.missingParent(t) : []
  const missing = tree.missingToUnlock(t)
  return (
  <div className="tooltip">
    <div className="tooltip-name">{t.name}</div>
    <div>
      Rank {rank}/{t.ranks.length}
    </div>
    {bought && missing > 0 && (
      <div className="tooltip-red">
        Requires {plural(t.unlock!, 'point')} in {title} talents
      </div>
    )}
    {required.length > 0 && <div className="tooltip-red">Requires {required.join(' and ')}</div>}
    {parents.length > 0 && <div className="tooltip-red">Requires {parents.join(' or ')}</div>}
    {other && <div className="tooltip-muted">A choice: learn this or {other.name}</div>}
    {!bought ? (
      <div className="tooltip-muted">{rank > 0 ? 'Granted' : 'Granted once what it needs is learned'}</div>
    ) : (
      <div className="tooltip-muted">
        {plural(t.cost ?? 0, 'point')} per rank{isSignature(t, specId) ? '; rank 1 comes with the spec' : ''}
      </div>
    )}
    <div className="tooltip-desc tooltip-gap">
      <GameText text={shown.text} />
    </div>
    {next && (
      <>
        <div className="tooltip-gap">Next rank:</div>
        <div className="tooltip-desc">
          <GameText text={next.text} />
        </div>
      </>
    )}
    {reasons.length > 0 && (
      <div className="tooltip-muted tooltip-gap">
        {counted ? 'Partly counted: ' : 'Not counted: '}
        {reasons.join(', ')}
      </div>
    )}
    {bought && (
      <div className="tooltip-gap">
        {other ? (
          rank === 0 &&
          (!addBlock ? (
            <div className="tooltip-green">{tree.rank(other) ? 'Click to choose it instead' : 'Click to choose'}</div>
          ) : (
            (addBlock.kind === 'points' || addBlock.kind === 'needed') && (
              <div className="tooltip-red">{blockText(addBlock)}</div>
            )
          ))
        ) : !addBlock ? (
          <div className="tooltip-green">Click to learn</div>
        ) : (
          addBlock.kind === 'points' && <div className="tooltip-red">{blockText(addBlock)}</div>
        )}
        {rank > 0 &&
          (removeBlock ? (
            <div className="tooltip-muted">Can&apos;t unlearn: {blockText(removeBlock).toLowerCase()}</div>
          ) : (
            <div className="tooltip-green">Right-click to unlearn</div>
          ))}
      </div>
    )}
  </div>
  )
}

/** The race's passives, always on. */
function Racials({ title, racials }: { title: string; racials: RaceTrait[] }) {
  return (
    <section className="talent-tree talent-wide">
      <h3>{title}</h3>
      <ul>
        {racials.map((r) => {
          const reasons = [...new Set(r.effects.flatMap((e) => (e.notCounted ? [NOT_COUNTED[e.notCounted]] : [])))]
          const counted = r.effects.some((e) => !e.notCounted)
          return (
            <li key={r.spell} className="talent on talent-static">
              <span className="talent-icon">
                <ItemIcon icon={r.icon} size="small" />
              </span>
              <div className="talent-body">
                <div className="talent-head">
                  <span className="talent-name">{r.name}</span>
                  <span className="talent-tag">Always on</span>
                </div>
                <div className="talent-text">
                  <GameText text={r.text} />
                </div>
                {reasons.length > 0 && (
                  <p className="talent-note">
                    {counted ? 'Partly counted: ' : 'Not counted: '}
                    {reasons.join(', ')}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * The class's stances and the buffs it keeps up on itself (Battle Shout, a Paladin's aura), at
 * their rank at the level cap: off until switched on, then counted in the Stats view under
 * Conditional with the boosts of the talents learned. Of those that can't be up together (one
 * stance, one aura), switching one on switches the others off.
 */
function ClassBuffs({
  cls,
  specId,
  choices,
  onBuff,
}: {
  cls: ClassInfo
  specId: number | undefined
  choices: TalentChoices
  onBuff: (buff: ClassBuff, up: boolean) => void
}) {
  const buffs = cls.buffs ?? []
  const ranks = talentRanks(cls, specId, choices)
  const talentName = new Map((cls.talents ?? []).map((t) => [t.id, t.name]))
  const counted = new Set(activeClassBuffs(cls, choices).map((b) => b.id))
  // A buff's text and notes, the same in a list row or as one option of a choice.
  const body = (b: ClassBuff, id: string, tag: boolean) => {
    const reasons = [...new Set(b.effects.flatMap((e) => (e.notCounted && !isConditionalEffect(e) ? [NOT_COUNTED[e.notCounted]] : [])))]
    const boosts = buffBoostsHad(b, ranks)
    return (
      <div className="talent-body">
        <div className="talent-head">
          <label htmlFor={id} className="talent-name">
            {b.name}
          </label>
          {tag && b.stance && <span className="talent-tag">Stance</span>}
        </div>
        {b.text && (
          <div className="talent-text">
            <GameText text={b.text} />
          </div>
        )}
        {boosts.length > 0 && (
          <p className="talent-note">
            With{' '}
            {boosts.map((x) => `${talentName.get(x.talent) ?? 'a talent'} (+${x.value}${x.percent ? '%' : ''})`).join(', ')}
          </p>
        )}
        {reasons.length > 0 && <p className="talent-note">Not counted: {reasons.join(', ')}</p>}
      </div>
    )
  }
  return (
    <section className="talent-tree talent-wide">
      <h3>
        {cls.name} <span className="talent-track-hint">stances and buffs you keep up; counted in Stats, not in item scores</span>
      </h3>
      <ul>
        {classBuffChoices(buffs).map((entry) => {
          if ('buff' in entry) {
            const b = entry.buff
            const up = !!choices[classBuffKey(b.id)]
            const id = `class-buff-${b.id}`
            return (
              <li key={b.id} className={`talent${up && counted.has(b.id) ? ' on' : ''}`}>
                <input id={id} type="checkbox" checked={up} onChange={(e) => onBuff(b, e.target.checked)} />
                <label htmlFor={id} className="talent-icon">
                  <ItemIcon icon={b.icon} size="small" />
                </label>
                {body(b, id, true)}
              </li>
            )
          }
          // One at a time: radio buttons side by side; clicking the one that's on switches it off.
          const name = `class-choice-${entry.options[0]!.id}`
          return (
            <li key={name} className="talent-choice-set">
              <div className="talent-choice-set-head" id={`${name}-head`}>
                {entry.name}
                <span className="talent-track-hint">{entry.stances ? 'stance: ' : ''}one at a time</span>
              </div>
              <div className="talent-choice-options" role="radiogroup" aria-labelledby={`${name}-head`} style={{ '--options': entry.options.length } as CSSProperties}>
                {entry.options.map((b) => {
                  const up = !!choices[classBuffKey(b.id)]
                  const id = `class-buff-${b.id}`
                  return (
                    <div key={b.id} className={`talent${up && counted.has(b.id) ? ' on' : ''}`}>
                      <input
                        id={id}
                        type="radio"
                        name={name}
                        checked={up}
                        onChange={(e) => e.target.checked && onBuff(b, true)}
                        onClick={() => up && onBuff(b, false)}
                      />
                      <label htmlFor={id} className="talent-icon">
                        <ItemIcon icon={b.icon} size="small" />
                      </label>
                      {body(b, id, false)}
                    </div>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** What makes a conditional's effects count: cast, a proc (at its most stacks) or a form. */
function conditionTag(effects: TalentEffect[]): string | undefined {
  const kinds = new Set(effects.filter(isConditionalEffect).map((e) => e.notCounted))
  const stacks = Math.max(0, ...effects.map((e) => e.stacks ?? 0))
  const tags = [
    ...(kinds.has('active') ? ['Cast'] : []),
    ...(kinds.has('proc') ? [stacks > 1 ? `Proc, ${stacks} stacks` : 'Proc'] : []),
    ...(kinds.has('form') ? ['In a form'] : []),
  ]
  return tags.length ? tags.join(' · ') : undefined
}

/**
 * The talents that aren't always on: buffs the character casts (Protective Roar, Golem Form), the
 * buffs procs give (Parry Dance, counted at its most stacks) and bonuses in a form. Each is off
 * until switched on, then counted in the Stats view under Conditional. Item scores leave them out.
 */
function ConditionalBuffs({
  buffs,
  choices,
  onBuff,
}: {
  buffs: [TalentInfo, number][]
  choices: TalentChoices
  onBuff: (talent: TalentInfo, up: boolean) => void
}) {
  return (
    <section className="talent-tree talent-wide">
      <h3>
        Conditionals <span className="talent-track-hint">switch on what&apos;s up; counted in Stats, not in item scores</span>
      </h3>
      <ul>
        {buffs.map(([t, rank]) => {
          const up = !!choices[buffKey(t.id)]
          const shown = t.ranks[rank - 1]!
          const reasons = [
            ...new Set(shown.effects.flatMap((e) => (e.notCounted && !isConditionalEffect(e) ? [NOT_COUNTED[e.notCounted]] : []))),
          ]
          const tag = conditionTag(shown.effects)
          const id = `talent-${t.id}-buff`
          return (
            <li key={t.id} className={`talent${up ? ' on' : ''}`}>
              <input id={id} type="checkbox" checked={up} onChange={(e) => onBuff(t, e.target.checked)} />
              <label htmlFor={id} className="talent-icon">
                <ItemIcon icon={t.icon} size="small" />
              </label>
              <div className="talent-body">
                <div className="talent-head">
                  <label htmlFor={id} className="talent-name">
                    {t.name}
                  </label>
                  {t.ranks.length > 1 && <span className="talent-tag">Rank {rank}</span>}
                  {tag && <span className="talent-tag">{tag}</span>}
                </div>
                <div className="talent-text">
                  <GameText text={shown.text} />
                </div>
                {reasons.length > 0 && <p className="talent-note">Not counted: {reasons.join(', ')}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
