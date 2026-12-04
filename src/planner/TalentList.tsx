import type { RaceTrait, TalentEffect, TalentInfo } from '../data/schema.ts'
import { GameText } from '../items/GameText.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { buffKey, debuffKey, hasDebuff, type TalentChoices, type TrackTier } from './talents.ts'

const NOT_COUNTED: Record<NonNullable<TalentEffect['notCounted']>, string> = {
  form: 'only in a form',
  weapon: 'only with some weapons',
  school: 'only for one school of magic',
  active: 'a buff you cast: switch it on under Conditional buffs',
  healing: 'only for healing',
  unmodelled: "a bonus the planner doesn't work out",
}

interface Props {
  classTree: TalentInfo[]
  specTree: TalentInfo[]
  /** Free choices (a support's buffs), one option per tier. */
  track: TrackTier[]
  /** The track's options that are buffs alone in their tier: switched on with the conditional buffs. */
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
 * The class's talents that change stats, the class tree beside the spec's: tick the ones the
 * character has, and pick the rank of those with several. Spec passives granted without points
 * are always on. The Stats view counts what's ticked.
 */
export function TalentList({ classTree, specTree, track, trackBuffs, conditional, racials, className, specName, raceName, available, choices, onChoices }: Props) {
  if (!available) {
    return (
      <p className="talent-empty">
        This data has no talents yet. They come from your game client: run the data update without <code>--no-client</code>, with
        the game closed.
      </p>
    )
  }
  const set = (id: number, rank: number) => {
    const next = { ...choices }
    if (rank > 0) next[id] = rank
    else delete next[id]
    // A debuff the talent puts on the target starts out kept up, and goes with the talent.
    const talent = [...classTree, ...specTree].find((t) => t.id === id)
    if (talent && hasDebuff(talent) && !talent.automatic) {
      if (rank > 0 && !choices[id]) next[debuffKey(id)] = 1
      if (rank === 0) delete next[debuffKey(id)]
    }
    // A buff goes with its talent.
    if (rank === 0) delete next[buffKey(id)]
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
  return (
    <div className="talent-trees">
      <TalentTree title="Class" talents={classTree} choices={choices} onSet={set} onDebuff={setDebuff} />
      {specName ? (
        <TalentTree title={specName} talents={specTree} choices={choices} onSet={set} onDebuff={setDebuff} />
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
      {racials.length > 0 && (
        <TalentTree
          title={raceName ? `${raceName} racials` : 'Racials'}
          wide
          // A racial is one always-on rank: the talent rows show it as such.
          talents={racials.map((r) => ({
            id: -r.spell,
            name: r.name,
            ...(r.icon && { icon: r.icon }),
            automatic: true,
            ranks: [{ spell: r.spell, text: r.text, effects: r.effects }],
          }))}
          choices={choices}
          onSet={set}
          onDebuff={setDebuff}
        />
      )}
    </div>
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

function TalentTree({
  title,
  talents,
  choices,
  onSet,
  onDebuff,
  wide,
}: {
  title: string
  talents: TalentInfo[]
  choices: TalentChoices
  onSet: (id: number, rank: number) => void
  onDebuff: (id: number, up: boolean) => void
  /** Spans both columns, like the support track. */
  wide?: boolean
}) {
  return (
    <section className={wide ? 'talent-tree talent-wide' : 'talent-tree'}>
      <h3>{title}</h3>
      {talents.length === 0 ? (
        <p className="talent-empty">No talents here change stats.</p>
      ) : (
        <ul>
          {talents.map((t) => (
            <TalentRow
              key={t.id}
              talent={t}
              rank={choices[t.id] ?? 0}
              debuffUp={!!choices[debuffKey(t.id)]}
              onSet={(rank) => onSet(t.id, rank)}
              onDebuff={(up) => onDebuff(t.id, up)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function TalentRow({
  talent,
  rank,
  debuffUp,
  onSet,
  onDebuff,
}: {
  talent: TalentInfo
  rank: number
  debuffUp: boolean
  onSet: (rank: number) => void
  onDebuff: (up: boolean) => void
}) {
  const on = talent.automatic || rank > 0
  const shown = talent.ranks[Math.min(Math.max(talent.automatic ? talent.ranks.length : rank, 1), talent.ranks.length) - 1]!
  const reasons = [...new Set(shown.effects.flatMap((e) => (e.notCounted ? [NOT_COUNTED[e.notCounted]] : [])))]
  const counted = shown.effects.some((e) => !e.notCounted)
  const id = `talent-${talent.id}`
  return (
    <li className={`talent${on ? ' on' : ''}`}>
      <input
        id={id}
        type="checkbox"
        checked={on}
        disabled={talent.automatic}
        onChange={(e) => onSet(e.target.checked ? Math.max(rank, talent.ranks.length) : 0)}
      />
      <label htmlFor={id} className="talent-icon">
        <ItemIcon icon={talent.icon} size="small" />
      </label>
      <div className="talent-body">
        <div className="talent-head">
          <label htmlFor={id} className="talent-name">
            {talent.name}
          </label>
          {talent.automatic ? (
            <span className="talent-tag">Always on</span>
          ) : (
            talent.ranks.length > 1 && (
              // Picking a rank also ticks the talent.
              <span className="talent-rank">
                Rank
                <span className="segmented" role="group" aria-label={`${talent.name} rank`}>
                  {talent.ranks.map((_, i) => (
                    <button key={i} type="button" aria-pressed={on && rank === i + 1} onClick={() => onSet(i + 1)}>
                      {i + 1}
                    </button>
                  ))}
                </span>
              </span>
            )
          )}
        </div>
        <p className="talent-text">
          <GameText text={shown.text} />
        </p>
        {reasons.length > 0 && (
          <p className="talent-note">
            {counted ? 'Partly counted: ' : 'Not counted: '}
            {reasons.join(', ')}
          </p>
        )}
        {on && hasDebuff(talent) && <DebuffToggle talent={talent} up={debuffUp} onChange={onDebuff} />}
      </div>
    </li>
  )
}

/**
 * The buffs the character casts (Protective Roar, Golem Form): each off until switched on, then
 * counted in the Stats view under Conditional. Item scores leave them out.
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
        Conditional buffs <span className="talent-track-hint">switch on what&apos;s up; counted in Stats, not in item scores</span>
      </h3>
      <ul>
        {buffs.map(([t, rank]) => {
          const up = !!choices[buffKey(t.id)]
          const shown = t.ranks[rank - 1]!
          const reasons = [
            ...new Set(shown.effects.flatMap((e) => (e.notCounted && e.notCounted !== 'active' ? [NOT_COUNTED[e.notCounted]] : []))),
          ]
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
