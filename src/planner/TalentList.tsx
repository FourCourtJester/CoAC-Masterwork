import type { TalentEffect, TalentInfo } from '../data/schema.ts'
import { GameText } from '../items/GameText.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import type { TalentChoices } from './talents.ts'

const NOT_COUNTED: Record<NonNullable<TalentEffect['notCounted']>, string> = {
  form: 'only in a form',
  weapon: 'only with some weapons',
  school: 'only for one school of magic',
  active: 'a buff you cast, not always on',
  unmodelled: "a bonus the planner doesn't work out",
}

interface Props {
  classTree: TalentInfo[]
  specTree: TalentInfo[]
  specName?: string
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
export function TalentList({ classTree, specTree, specName, available, choices, onChoices }: Props) {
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
    onChoices(next)
  }
  return (
    <div className="talent-trees">
      <TalentTree title="Class" talents={classTree} choices={choices} onSet={set} />
      {specName ? (
        <TalentTree title={specName} talents={specTree} choices={choices} onSet={set} />
      ) : (
        <p className="talent-empty">Choose a spec for the character (the pencil above) to see its talents.</p>
      )}
    </div>
  )
}

function TalentTree({
  title,
  talents,
  choices,
  onSet,
}: {
  title: string
  talents: TalentInfo[]
  choices: TalentChoices
  onSet: (id: number, rank: number) => void
}) {
  return (
    <section className="talent-tree">
      <h3>{title}</h3>
      {talents.length === 0 ? (
        <p className="talent-empty">No talents here change stats.</p>
      ) : (
        <ul>
          {talents.map((t) => (
            <TalentRow key={t.id} talent={t} rank={choices[t.id] ?? 0} onSet={(rank) => onSet(t.id, rank)} />
          ))}
        </ul>
      )}
    </section>
  )
}

function TalentRow({ talent, rank, onSet }: { talent: TalentInfo; rank: number; onSet: (rank: number) => void }) {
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
              <select
                value={rank || talent.ranks.length}
                onChange={(e) => onSet(Number(e.target.value))}
                aria-label={`${talent.name} rank`}
                disabled={!on}
              >
                {talent.ranks.map((_, i) => (
                  <option key={i} value={i + 1}>
                    Rank {i + 1}/{talent.ranks.length}
                  </option>
                ))}
              </select>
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
      </div>
    </li>
  )
}
