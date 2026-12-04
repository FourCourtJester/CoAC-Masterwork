import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import type { ClassInfo, RaceTrait, TalentEffect, TalentInfo } from '../data/schema.ts'
import { GameText } from '../items/GameText.tsx'
import { placeBeside } from '../items/HoverTooltip.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { gridLayout, isBought, isSignature, TalentTree, type TalentBlock, type TalentProblem } from './talentTree.ts'
import { useTreeBackgrounds } from './treeBackgrounds.ts'
import { buffKey, debuffKey, hasDebuff, isConditionalEffect, type TalentChoices, type TrackTier } from './talents.ts'

const NOT_COUNTED: Record<NonNullable<TalentEffect['notCounted']>, string> = {
  form: 'only in a form: switch it on under Conditionals',
  weapon: 'only with some weapons',
  school: 'only for one school of magic',
  active: 'a buff you cast: switch it on under Conditionals',
  proc: 'a buff when it procs: switch it on under Conditionals',
  healing: 'only for healing',
  unmodelled: "a bonus the planner doesn't work out",
}

/** A talent's place in the grid: icons this wide, this far apart (px). */
const NODE = 40
const GAP = 22
const CELL = NODE + GAP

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
  choices: TalentChoices
  onChoices: (choices: TalentChoices) => void
}

/**
 * The class tree beside the spec's, as in the game: click a talent to learn a rank, right-click to
 * give one back, within each tree's points, its rows' locks and what each talent needs first. The
 * Stats view counts what's learned.
 */
export function TalentList({ cls, specId, track, trackBuffs, conditional, racials, className, specName, raceName, available, choices, onChoices }: Props) {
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
  const problems = tree.problems()
  const debuffs = [...tree.classTree, ...tree.specTree].filter((t) => tree.rank(t) > 0 && hasDebuff(t))
  return (
    <div className="talent-trees">
      {problems.length > 0 && <TalentProblems problems={problems} />}
      <TreeGrid
        title={className ?? 'Class'}
        which="class"
        background={cls && background(`class-${cls.id}`)}
        talents={tree.classTree}
        tree={tree}
        specId={specId}
        onRank={setRank}
        onReset={() => onChoices(tree.reset('class'))}
      />
      {specName ? (
        <TreeGrid
          title={specName}
          which="spec"
          background={(specId !== undefined ? background(`spec-${specId}`) : undefined) ?? (cls && background(`class-${cls.id}`))}
          talents={tree.specTree}
          tree={tree}
          specId={specId}
          onRank={setRank}
          onReset={() => onChoices(tree.reset('spec'))}
        />
      ) : (
        <p className="talent-empty">Choose a spec for the character (the pencil above) to see its talents.</p>
      )}
      {track.length > 0 && (
        <TalentTrack
          title={className ? `Support track for ${className}` : 'Support track'}
          tiers={track}
          choices={choices}
          onPick={(tier, id) => {
            // One option per tier: picking one clears the others; picking it again clears it.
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
          }}
          onDebuff={setDebuff}
        />
      )}
      {conditional.length > 0 && <ConditionalBuffs buffs={conditional} choices={choices} onBuff={setBuff} />}
      {debuffs.length > 0 && (
        <section className="talent-tree talent-wide">
          <h3>
            Debuffs on the target <span className="talent-track-hint">counted while kept up</span>
          </h3>
          <ul>
            {debuffs.map((t) => (
              <li key={t.id} className="talent on talent-static">
                <span className="talent-icon">
                  <ItemIcon icon={t.icon} size="small" />
                </span>
                <div className="talent-body">
                  <div className="talent-head">
                    <span className="talent-name">{t.name}</span>
                  </div>
                  <DebuffToggle talent={t} up={!!choices[debuffKey(t.id)]} onChange={(up) => setDebuff(t.id, up)} />
                </div>
              </li>
            ))}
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
    case 'requires':
      return `Learn ${block.names.join(' and ')} first`
    case 'granted':
      return 'Granted, not bought'
    case 'signature':
      return 'Comes with the spec'
    case 'needed':
      return `${block.names.join(' and ')} ${block.names.length === 1 ? 'needs' : 'need'} it`
  }
}

/**
 * One tree as a grid of icons where the game places them, each with its rank: learned in gold,
 * one that can take a rank in green, locked ones dimmed. Lines run from a talent to what needs it.
 * Rows that unlock after points spent show how many on the left.
 */
function TreeGrid({
  title,
  which,
  background,
  talents,
  tree,
  specId,
  onRank,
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
  onReset: () => void
}) {
  // The talent whose tooltip is up, and where it is on screen.
  const [tip, setTip] = useState<{ id: number; rect: DOMRect }>()
  const { cells, rows, columns } = gridLayout(talents)
  const spent = tree.spent(which)
  const points = tree.points[which]
  const byId = new Map(cells.map((c) => [c.talent.id, c]))
  // The points each row unlocks after: the least of its bought talents'.
  const rowUnlock = new Map<number, TalentInfo>()
  for (const c of cells) {
    if (!c.talent.unlock || !isBought(c.talent)) continue
    const least = rowUnlock.get(c.row)
    if (!least || c.talent.unlock < least.unlock!) rowUnlock.set(c.row, c.talent)
  }
  const center = (c: { row: number; column: number }) => ({ x: c.column * CELL + NODE / 2, y: c.row * CELL + NODE / 2 })
  const shown = tip && byId.get(tip.id)?.talent
  const bought = talents.some((t) => isBought(t) && tree.rank(t) > 0 && !(isSignature(t, specId) && tree.rank(t) === 1))
  const add = (t: TalentInfo) => {
    if (!tree.addBlock(t)) onRank(t, tree.rank(t) + 1)
  }
  const remove = (t: TalentInfo, e?: MouseEvent) => {
    e?.preventDefault()
    if (!tree.removeBlock(t)) onRank(t, tree.rank(t) - 1)
  }
  const showTip = (t: TalentInfo, el: Element) => setTip({ id: t.id, rect: el.getBoundingClientRect() })
  // A scroll moves the talent from under its tooltip; a tap elsewhere (on a touch screen) puts it away.
  const open = !!tip
  useEffect(() => {
    if (!open) return
    const hide = () => setTip(undefined)
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element && e.target.closest('.talent-node'))) hide()
    }
    window.addEventListener('scroll', hide, true)
    document.addEventListener('pointerdown', away, true)
    return () => {
      window.removeEventListener('scroll', hide, true)
      document.removeEventListener('pointerdown', away, true)
    }
  }, [open])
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
            <div className="talent-grid-rows" style={{ height: rows * CELL - GAP }}>
              {[...rowUnlock].map(([row, least]) => (
                <span
                  key={row}
                  className={`talent-row-lock${tree.missingToUnlock(least) ? '' : ' open'}`}
                  style={{ top: row * CELL + NODE / 2 }}
                  data-tip={`This row unlocks after ${plural(least.unlock!, 'point')} spent in the tree on the rows above.`}
                >
                  {least.unlock}
                </span>
              ))}
            </div>
            <div
              className="talent-grid"
              style={{ width: columns * CELL - GAP, height: rows * CELL - GAP }}
              onMouseLeave={() => setTip(undefined)}
            >
              <svg className="talent-links" width={columns * CELL - GAP} height={rows * CELL - GAP} aria-hidden="true">
                {cells.flatMap((c) =>
                  (c.talent.requires ?? []).flatMap((id) => {
                    const from = byId.get(id)
                    if (!from) return []
                    const a = center(from)
                    const b = center(c)
                    return [
                      <line
                        key={`${id}-${c.talent.id}`}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        className={tree.rank(from.talent) > 0 ? 'met' : undefined}
                      />,
                    ]
                  }),
                )}
              </svg>
              {cells.map(({ talent: t, row, column }) => {
                const rank = tree.rank(t)
                const state = !isBought(t)
                  ? rank > 0
                    ? 'granted'
                    : 'locked'
                  : rank >= t.ranks.length
                    ? 'maxed'
                    : rank > 0
                      ? tree.addBlock(t)?.kind === 'points'
                        ? 'learned'
                        : 'learned open'
                      : tree.addBlock(t)
                        ? 'locked'
                        : 'open'
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`talent-node ${state}`}
                    style={{ left: column * CELL, top: row * CELL }}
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
          {shown && tip && <TalentTooltip talent={shown} title={title} rect={tip.rect} tree={tree} specId={specId} />}
        </>
      )}
    </section>
  )
}

/**
 * A talent's tooltip, as in the game: its name and rank, what it needs (in red until met), what
 * the rank does and the next, and what a click does. It stays up while the talent is clicked, so
 * the rank in it changes as it's learned.
 */
function TalentTooltip({
  talent: t,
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
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const rank = tree.rank(t)
  const shown = t.ranks[Math.max(rank, 1) - 1]!
  const next = rank > 0 && rank < t.ranks.length ? t.ranks[rank] : undefined
  const reasons = [...new Set(shown.effects.flatMap((e) => (e.notCounted ? [NOT_COUNTED[e.notCounted]] : [])))]
  const counted = shown.effects.some((e) => !e.notCounted)
  const bought = isBought(t)
  const addBlock = bought ? tree.addBlock(t) : undefined
  const removeBlock = bought && rank > 0 ? tree.removeBlock(t) : undefined
  const required = tree.missingRequired(t)
  const missing = tree.missingToUnlock(t)

  useLayoutEffect(() => {
    if (!box.current) return
    const r = box.current.getBoundingClientRect()
    setPosition(placeBeside(rect, 'right', { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight }))
  }, [rect, rank])

  return createPortal(
    <div
      ref={box}
      className="hover-tooltip talent-tooltip"
      role="tooltip"
      id={`talent-tip-${t.id}`}
      style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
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
            {!addBlock ? (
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
    </div>,
    document.body,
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
                <p className="talent-text">
                  <GameText text={r.text} />
                </p>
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
 * A support's track: tiers of buffs, each a choice of one (two supports in a raid pick different
 * ones to cover them all). Nothing counts until it's picked.
 */
function TalentTrack({
  title,
  tiers,
  choices,
  onPick,
  onDebuff,
}: {
  title: string
  tiers: TrackTier[]
  choices: TalentChoices
  onPick: (tier: TrackTier, id: number) => void
  onDebuff: (id: number, up: boolean) => void
}) {
  return (
    <section className="talent-tree talent-track">
      <h3>
        {title} <span className="talent-track-hint">pick one per tier</span>
      </h3>
      <ol>
        {tiers.map((tier, i) => {
          const picked = tier.options.find((t) => choices[t.id])
          return (
          <li key={tier.group} className="talent-tier">
            <span className="talent-tier-label">{tier.level ? `Level ${tier.level}` : `Tier ${i + 1}`}</span>
            <div className="talent-tier-options" role="radiogroup" aria-label={`${title}, tier ${i + 1}`}>
              {tier.options.map((t) => {
                const on = !!choices[t.id]
                const shown = t.ranks[t.ranks.length - 1]!
                const reasons = [...new Set(shown.effects.flatMap((e) => (e.notCounted ? [NOT_COUNTED[e.notCounted]] : [])))]
                const counted = shown.effects.some((e) => !e.notCounted)
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`talent talent-option${on ? ' on' : ''}`}
                    onClick={() => onPick(tier, t.id)}
                  >
                    <span className="talent-icon">
                      <ItemIcon icon={t.icon} size="small" />
                    </span>
                    <span className="talent-body">
                      <span className="talent-head">
                        <span className="talent-name">{t.name}</span>
                      </span>
                      <span className="talent-text">
                        <GameText text={shown.text} />
                      </span>
                      {reasons.length > 0 && (
                        <span className="talent-note">
                          {counted ? 'Partly counted: ' : 'Not counted: '}
                          {reasons.join(', ')}
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
            {picked && hasDebuff(picked) && (
              <DebuffToggle talent={picked} up={!!choices[debuffKey(picked.id)]} onChange={(up) => onDebuff(picked.id, up)} />
            )}
          </li>
          )
        })}
      </ol>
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
                <p className="talent-text">
                  <GameText text={shown.text} />
                </p>
                {reasons.length > 0 && <p className="talent-note">Not counted: {reasons.join(', ')}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Whether the debuff a talent puts on enemies (a better chance to hit or crit them) is kept up on
 * the target: counted only while it is.
 */
function DebuffToggle({ talent, up, onChange }: { talent: TalentInfo; up: boolean; onChange: (up: boolean) => void }) {
  const id = `talent-${talent.id}-debuff`
  return (
    <p className="talent-debuff">
      <input id={id} type="checkbox" checked={up} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id}>Debuff kept up on the target</label>
    </p>
  )
}
