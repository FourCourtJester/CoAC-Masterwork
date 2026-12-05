import { useState } from 'react'
import type { ClassInfo, Consumable, Item, RaceTrait, TalentInfo } from '../data/schema.ts'
import type { StatTotals } from './build.ts'
import { MANA_LINE, type RatingContext, STAT_GROUPS, type StatLine, type Weights, hasWeights } from './statLines.ts'
import { ConditionalList, TalentList, type TreeView } from './TalentList.tsx'
import { ConsumableList } from './ConsumableList.tsx'
import type { ConsumableChoices, ConsumableSlot } from './consumables.ts'
import type { TalentChoices, TrackTier } from './talents.ts'

const POWER_NAMES: Record<number, string> = { 0: 'Mana', 1: 'Rage', 2: 'Focus', 3: 'Energy', 6: 'Runic Power' }

const TREE_VIEW_KEY = 'coa-talent-trees'

/** Which talent trees show, kept for the viewer: both side by side, or one alone and larger. */
function useTreeView(): [TreeView, (view: TreeView) => void] {
  const [view, setView] = useState<TreeView>(() => {
    try {
      const saved = localStorage.getItem(TREE_VIEW_KEY)
      return saved === 'class' || saved === 'spec' ? saved : 'both'
    } catch {
      return 'both' // storage unavailable (a private window)
    }
  })
  const choose = (next: TreeView) => {
    setView(next)
    try {
      localStorage.setItem(TREE_VIEW_KEY, next)
    } catch {
      // Not kept: both trees show next time.
    }
  }
  return [view, choose]
}

const fmt = (n: number, decimals = 0) => n.toLocaleString(undefined, { maximumFractionDigits: decimals, minimumFractionDigits: decimals && n ? decimals : 0 })

export type StatView = 'stats' | 'weights' | 'talents' | 'conditionals' | 'consumables'

const VIEW_LABELS: Record<StatView, string> = {
  stats: 'Stats',
  weights: 'Stat weights',
  talents: 'Talents',
  conditionals: 'Conditionals',
  consumables: 'Consumables',
}

interface Props {
  totals: StatTotals
  power?: number
  /** Converts ratings to percentages and caps; without the class's conversions, only ratings show. */
  ratingContext: RatingContext
  view: StatView
  onView: (view: StatView) => void
  weights: Weights
  onWeights: (weights: Weights) => void
  /** The class's talent trees, the chosen spec's among them. */
  talents: {
    cls?: ClassInfo
    specId?: number
    track: TrackTier[]
    trackBuffs: TalentInfo[]
    conditional: [TalentInfo, number][]
    racials: RaceTrait[]
    className?: string
    specName?: string
    raceName?: string
    available: boolean
  }
  talentChoices: TalentChoices
  onTalentChoices: (choices: TalentChoices) => void
  consumables: {
    list: Consumable[]
    choices: ConsumableChoices
    onChoose: (slot: ConsumableSlot, id: number | undefined) => void
    onClear: () => void
    classId?: number
    equipped: Map<string, Item>
  }
}

/**
 * The character's totals, base stats plus gear, grouped into small panels. Every stat is listed,
 * zeros dimmed, so it's clear what the gear gives and what it doesn't; a panel with nothing in it
 * fades further. The Weights view puts an input in place of each number: the weight of that stat
 * when scoring items in the slot picker.
 */
export function StatSummary({
  totals,
  power,
  ratingContext,
  view,
  onView,
  weights,
  onWeights,
  talents,
  talentChoices,
  onTalentChoices,
  consumables,
}: Props) {
  const weighting = view === 'weights'
  const [trees, setTrees] = useTreeView()
  // One tree alone needs a spec to choose from; without one, the class tree shows as usual.
  const shownTrees = talents.specName ? trees : 'both'
  return (
    <section className={`stat-summary${weighting ? ' weighting' : ''}`} aria-label="Character stats">
      <div className="stat-summary-bar">
        <div className="segmented" role="group" aria-label="Show">
          {(['stats', 'weights', 'talents', 'conditionals', 'consumables'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => onView(v)}>
              {VIEW_LABELS[v]}
            </button>
          ))}
        </div>
        {weighting && (
          <>
            <span
              className="stat-summary-hint"
              data-tip="An item's score is each of its stats times that stat's weight, added up. The slot picker sorts by it."
            >
              Score = each stat × its weight, added up. The slot picker sorts by it.
            </span>
            {hasWeights(weights) && (
              <button type="button" className="link-button" onClick={() => onWeights({})}>
                Clear weights
              </button>
            )}
          </>
        )}
        {view === 'talents' && (
          <>
            {talents.specName && (
              <div className="segmented tree-view" role="group" aria-label="Trees">
                {(['both', 'class', 'spec'] as const).map((v) => (
                  <button key={v} type="button" aria-pressed={shownTrees === v} onClick={() => setTrees(v)}>
                    {v === 'both' ? 'Both' : v === 'class' ? (talents.className ?? 'Class') : talents.specName}
                  </button>
                ))}
              </div>
            )}
            <span
              className="stat-summary-hint"
              data-tip="Your class tree and your spec's, as in the game: click a talent to learn a rank, right-click to give one back. The Stats view counts what's learned."
            >
              Click to learn a rank, right-click to give one back.
            </span>
            {Object.keys(talentChoices).length > 0 && (
              <button type="button" className="link-button" onClick={() => onTalentChoices({})}>
                Clear talents
              </button>
            )}
          </>
        )}
        {view === 'conditionals' && (
          <span
            className="stat-summary-hint"
            data-tip="Buffs your talents cast, procs and forms, debuffs kept up on the target, and your race's passives. Switch on what's up: the Stats view counts it; item scores leave it out."
          >
            Switch on what&apos;s up: counted in Stats, not in item scores.
          </span>
        )}
        {view === 'consumables' && (
          <>
            <span
              className="stat-summary-hint"
              data-tip="Flasks, elixirs, food and weapon oils, as the server stacks them. The Stats view counts them; item scores leave them out."
            >
              Counted in Stats, not in item scores.
            </span>
            {Object.keys(consumables.choices).length > 0 && (
              <button type="button" className="link-button" onClick={consumables.onClear}>
                Clear consumables
              </button>
            )}
          </>
        )}
      </div>
      {view === 'consumables' ? (
        <ConsumableList
          consumables={consumables.list}
          choices={consumables.choices}
          onChoose={consumables.onChoose}
          classId={consumables.classId}
          equipped={consumables.equipped}
          weights={weights}
        />
      ) : view === 'talents' ? (
        <TalentList {...talents} trees={shownTrees} choices={talentChoices} onChoices={onTalentChoices} />
      ) : view === 'conditionals' ? (
        <ConditionalList {...talents} choices={talentChoices} onChoices={onTalentChoices} />
      ) : (
      /* Three rows of three, each row's panels the same height. */
      <div className="stat-groups">
        {STAT_GROUPS.map((g) => {
          // Classes without mana show their power type, which has nothing to weigh.
          const lines = g.lines
            // Stats worked out from others have no weight of their own.
            .filter((l) => !(weighting && l.derived))
            .map((l): StatLine | string =>
            l === MANA_LINE && totals.mana <= 0 ? (power !== undefined ? (POWER_NAMES[power] ?? '') : '') : l,
          )
          // Empty when every line comes to nothing (a crit chance counts even without crit rating).
          const empty = lines.every((l) => {
            if (typeof l === 'string') return false
            const detail = l.detail?.(totals, ratingContext)
            return detail ? !!detail.zero : l.total(totals) === 0
          })
          return (
            <div key={g.title} className={`stat-group${empty && !weighting ? ' stat-group-empty' : ''}`}>
              <h3>{g.title}</h3>
              <dl>
                {lines.map((l) =>
                  typeof l === 'string' ? (
                    <div key="power" className="stat-row">
                      <dt>Power</dt>
                      <dd>{l}</dd>
                    </div>
                  ) : weighting ? (
                    <WeightRow
                      key={l.id}
                      line={l}
                      weight={weights[l.id]}
                      onChange={(w) => {
                        const next = { ...weights }
                        if (w) next[l.id] = w
                        else delete next[l.id]
                        onWeights(next)
                      }}
                    />
                  ) : (
                    <StatRow key={l.id} line={l} totals={totals} ratingContext={ratingContext} />
                  ),
                )}
              </dl>
            </div>
          )
        })}
      </div>
      )}
    </section>
  )
}

/** A stat's total, and beside it what that comes to (a percentage, or progress toward a cap). */
function StatRow({ line, totals, ratingContext }: { line: StatLine; totals: StatTotals; ratingContext: RatingContext }) {
  const value = line.total(totals)
  const detail = line.detail?.(totals, ratingContext)
  // What a rating comes to shows in its place; the rating itself moves to the tooltip, under the heading.
  if (detail || line.derived) {
    const [head, ...rest] = detail?.title.split('\n') ?? []
    const amount = line.derived || detail?.namesRating || detail?.tip ? [] : [`${line.amountLabel ?? `${line.label} rating`}: ${fmt(value, line.decimals)}`]
    return (
      <div
        className={`stat-row${detail && !detail.zero ? '' : ' stat-zero'}`}
        data-tip={detail && [head, ...amount, ...rest].join('\n')}
        data-tip-rich={detail?.tip && JSON.stringify(detail.tip)}
      >
        <dt>{line.label}</dt>
        <dd>
          <span className={detail?.capped ? 'stat-value-capped' : undefined}>{detail?.text ?? '–'}</span>
        </dd>
      </div>
    )
  }
  return (
    <div className={`stat-row${value === 0 ? ' stat-zero' : ''}`}>
      <dt>{line.label}</dt>
      <dd>
        <span>{fmt(value, line.decimals)}</span>
      </dd>
    </div>
  )
}

/**
 * A stat's weight. The text is kept as typed ("1." on the way to "1.5") and the weight saved
 * whenever it reads as a number; blank means no weight. A weighted stat's input is lit.
 */
function WeightRow({ line, weight, onChange }: { line: StatLine; weight?: number; onChange: (w: number | undefined) => void }) {
  const [text, setText] = useState(weight !== undefined ? String(weight) : '')
  // Follow a change from outside (Clear weights, a shared link) that the text doesn't already say.
  const [seen, setSeen] = useState(weight)
  if (weight !== seen) {
    setSeen(weight)
    if (readWeight(text) !== weight) setText(weight !== undefined ? String(weight) : '')
  }
  const set = !!readWeight(text)
  return (
    <div className={`stat-row${set ? ' weight-set' : ' stat-zero'}`}>
      <dt>
        <label htmlFor={`weight-${line.id}`}>{line.label}</label>
      </dt>
      <dd>
        <input
          id={`weight-${line.id}`}
          className="weight-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={text}
          onChange={(e) => {
            const v = e.target.value
            if (!/^-?\d*\.?\d*$/.test(v.trim())) return
            setText(v)
            const w = readWeight(v)
            if (w !== weight) onChange(w)
          }}
        />
      </dd>
    </div>
  )
}

/** A typed weight: blank, "-" or zero mean none. */
function readWeight(text: string): number | undefined {
  const n = Number(text.trim())
  return text.trim() === '' || text.trim() === '-' || !Number.isFinite(n) || n === 0 ? undefined : n
}
