import { CONSUMABLE_SLOT_ICONS } from '../../coac-spellbook/schema/consumableIcons.ts'
import type { Consumable, Item, TalentEffect } from '../../coac-spellbook/schema/schema.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { isPreview } from '../data/preview.ts'
import { GameText } from '../items/GameText.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { UpcomingMenu, UpcomingTag } from '../items/Upcoming.tsx'
import { itemStatsShort } from '../items/statText.ts'
import { Icon } from '../ui/icons.tsx'
import {
  CONSUMABLE_SLOTS,
  type ConsumableChoices,
  type ConsumableSlot,
  consumableFits,
  consumableScore,
  consumableStats,
} from './consumables.ts'
import type { Weights } from './statLines.ts'
import { uncounted } from './talents.ts'

const NOT_COUNTED: Partial<Record<NonNullable<TalentEffect['notCounted']>, string>> = {
  school: 'only for one school of magic',
  weapon: 'only with some weapons',
  healing: 'only for healing',
  unmodelled: "a bonus the planner doesn't work out",
}

const HAND_NAMES: Partial<Record<ConsumableSlot, string>> = { mainHand: 'main hand', offHand: 'off hand', ranged: 'ranged slot' }

interface Props {
  consumables: Consumable[]
  choices: ConsumableChoices
  onChoose: (slot: ConsumableSlot, id: number | undefined) => void
  classId?: number
  /** The equipped gear by slot key: an oil or stone needs a weapon in its hand. */
  equipped: Map<string, Item>
  weights: Weights
}

/**
 * A pick per consumable slot, as the server stacks them: a flask, or a battle and a guardian
 * elixir; one food; an oil or stone on each weapon. The lists sort by the stat weights, best first.
 */
export function ConsumableList({ consumables, choices, onChoose, classId, equipped, weights }: Props) {
  const { file, preview } = useItemData()
  const byId = new Map(consumables.map((c) => [c.id, c]))
  return (
    <div className="talent-trees">
      <section className="talent-tree talent-wide consumable-list">
        <h3>
          Consumables <span className="talent-track-hint">a flask or two elixirs, one food, and an oil or stone on each weapon</span>
          <UpcomingMenu />
        </h3>
        <ul>
          {CONSUMABLE_SLOTS.map(({ key, label }) => {
            const id = choices[key]
            const options = consumables
              // The coming phase's are offered while upcoming gear is on; a chosen one stays.
              .filter((c) => preview?.shown || !isPreview(c, file) || c.id === id)
              .filter((c) => consumableFits(c, key, classId, equipped))
              .map((c) => ({ c, score: consumableScore(c, weights) }))
              .sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name))
            const chosen = id !== undefined ? byId.get(id) : undefined
            const fits = !!chosen && options.some((o) => o.c === chosen)
            // A stored flask beside elixirs (an old link): the flask counts.
            const flasked = (key === 'battle' || key === 'guardian') && choices.flask !== undefined && byId.has(choices.flask)
            const hand = HAND_NAMES[key]
            const noWeapon = hand !== undefined && equipped.get(key)?.class !== 2
            const reasons = chosen
              ? [...new Set(chosen.effects.flatMap((e) => (uncounted(e) && NOT_COUNTED[uncounted(e)!] ? [NOT_COUNTED[uncounted(e)!]!] : [])))]
              : []
            const selectId = `consumable-${key}`
            return (
              <li key={key} className={`talent consumable${chosen && fits && !flasked ? ' on' : ''}`}>
                <span className={`talent-icon${chosen ? '' : ' consumable-empty'}`}>
                  <ItemIcon icon={chosen?.icon ?? CONSUMABLE_SLOT_ICONS[key]} size="small" />
                </span>
                <div className="talent-body">
                  <div className="talent-head">
                    <label htmlFor={selectId} className="talent-name">
                      {label}
                    </label>
                    <span className="consumable-pick">
                    <select
                      id={selectId}
                      className={`consumable-select${chosen ? ' has-clear' : ''}`}
                      value={id ?? ''}
                      disabled={!options.length && !chosen}
                      onChange={(e) => onChoose(key, e.target.value ? Number(e.target.value) : undefined)}
                    >
                      <option value="">{options.length ? 'None' : noWeapon ? `No weapon in the ${hand}` : 'None available'}</option>
                      {chosen && !fits && <option value={chosen.id}>{chosen.name}</option>}
                      {options.map(({ c }) => {
                        const stats = itemStatsShort(consumableStats(c))
                        return (
                          <option key={c.id} value={c.id}>
                            {stats ? `${c.name} (${stats})` : c.name}
                            {isPreview(c, file) && ' · Upcoming'}
                          </option>
                        )
                      })}
                    </select>
                    {chosen && (
                      <button
                        type="button"
                        className="consumable-clear"
                        aria-label={`Remove ${chosen.name}`}
                        data-tip={`Remove ${chosen.name}`}
                        onClick={() => onChoose(key, undefined)}
                      >
                        <Icon name="x" size={14} />
                      </button>
                    )}
                    </span>
                  </div>
                  {chosen && (
                    <div className="talent-text">
                      <UpcomingTag of={chosen} /> <span className={`q${chosen.quality}`}>{chosen.name}</span>: <GameText text={chosen.text} />
                    </div>
                  )}
                  {chosen && !fits && (
                    <p className="talent-note">
                      Not counted: {noWeapon ? `no weapon in the ${hand}` : hand ? `doesn't go on the ${hand} weapon` : "your class can't use it"}
                    </p>
                  )}
                  {chosen && fits && flasked && <p className="talent-note">Not counted: the flask takes the place of both elixirs</p>}
                  {chosen && fits && !flasked && reasons.length > 0 && <p className="talent-note">Not counted: {reasons.join(', ')}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
