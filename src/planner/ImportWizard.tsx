import { useState } from 'react'
import type { ClassInfo, Consumable, Item, RaceInfo } from '../../coac-spellbook/schema/schema.ts'
import type { Build } from './build.ts'
import { raceTraits } from './build.ts'
import { CharacterCreator, type CharacterDraft } from './CharacterCreator.tsx'
import { ConsumableList } from './ConsumableList.tsx'
import { chooseConsumable, type ConsumableChoices } from './consumables.ts'
import { addedKeys, gameConditionals, gameConsumables, type GameState } from './fromGame.ts'
import { ConditionalList } from './TalentList.tsx'
import { conditionalBuffs, type TalentChoices, trackTalents } from './talents.ts'

interface Props {
  classes: ClassInfo[]
  races: RaceInfo[]
  /** The build the add-on's link carries. */
  build: Build
  /** What was up on the character in the game; none from Masterwork 0.1.0. */
  state: GameState | undefined
  /** The build's gear as rolled, by slot key: oils and stones need a weapon. */
  equipped: Map<string, Item>
  consumables: Consumable[]
  title: string
  closable: boolean
  onSubmit: (draft: CharacterDraft, talents: TalentChoices, consumables: ConsumableChoices) => void
  onCancel: () => void
}

/** The conditionals and consumables being reviewed, for one class and spec. */
interface Review {
  key: string
  talents: TalentChoices
  consumables: ConsumableChoices
  /** How many of each the game switched on. */
  conditionalsOn: number
  consumablesOn: number
}

/**
 * Saving a character from the game: its name, race, class and spec, then its conditionals and
 * consumables with what was up in the game already switched on, to check and add to.
 */
export function ImportWizard({ classes, races, build, state, equipped, consumables, title, closable, onSubmit, onCancel }: Props) {
  const [review, setReview] = useState<Review>()

  // Worked out as the character's step is left: a new class or spec starts its review again.
  const startReview = (draft: CharacterDraft) => {
    const key = `${draft.classId}-${draft.specId ?? ''}`
    if (review?.key === key) return
    const cls = classes.find((c) => c.id === draft.classId)
    // The link's talents are for its own class.
    const base = draft.classId === build.classId ? (build.talents ?? {}) : {}
    const talents = state ? gameConditionals(cls, draft.specId, base, state) : base
    const chosen = state ? gameConsumables(consumables, draft.classId, equipped, state) : (build.consumables ?? {})
    setReview({
      key,
      talents,
      consumables: chosen,
      conditionalsOn: addedKeys(base, talents).length,
      consumablesOn: state ? Object.keys(chosen).length : 0,
    })
  }

  const fromGame = (count: number, what: string) =>
    !state ? (
      <>
        Update Masterwork to 0.2.0 or later to bring the {what} that are up on your character. Switch on what you use.
      </>
    ) : count ? (
      <>
        {count} switched on from the game. Check them, and switch on what you use that wasn't up when you exported.
      </>
    ) : (
      <>None were up in the game. Switch on what you use.</>
    )

  return (
    <CharacterCreator
      classes={classes}
      races={races}
      title={title}
      hint="From the game: check the name, race, class and spec. A description is optional."
      initial={{
        ...(build.name && { name: build.name }),
        ...(build.classId !== undefined && { classId: build.classId }),
        ...(build.raceId !== undefined && { raceId: build.raceId }),
        ...(build.specId !== undefined && { specId: build.specId }),
      }}
      submitLabel="Save"
      closable={closable}
      onCancel={onCancel}
      onLeaveCharacter={startReview}
      onSubmit={(draft) => review && onSubmit(draft, review.talents, review.consumables)}
      steps={[
        {
          label: 'Conditionals',
          content: (draft) => {
            if (!review) return null
            const cls = classes.find((c) => c.id === draft.classId)
            const race = races.find((r) => r.id === draft.raceId)
            return (
              <div className="creator-review">
                <p className="creator-hint">{fromGame(review.conditionalsOn, 'buffs and forms')}</p>
                <ConditionalList
                  {...(cls && { cls })}
                  {...(draft.specId !== undefined && { specId: draft.specId })}
                  {...trackTalents(cls, draft.specId)}
                  conditional={conditionalBuffs(cls, draft.specId, review.talents)}
                  racials={raceTraits(cls, race)}
                  {...(race && { raceName: race.name })}
                  available={!!cls?.talents?.length}
                  choices={review.talents}
                  onChoices={(talents) => setReview({ ...review, talents })}
                />
              </div>
            )
          },
        },
        {
          label: 'Consumables',
          content: (draft) =>
            review && (
              <div className="creator-review">
                <p className="creator-hint">{fromGame(review.consumablesOn, 'flask, elixirs, food and oils')}</p>
                <ConsumableList
                  consumables={consumables}
                  choices={review.consumables}
                  onChoose={(slot, id) => setReview({ ...review, consumables: chooseConsumable(review.consumables, slot, id) })}
                  classId={draft.classId}
                  equipped={equipped}
                  weights={build.weights ?? {}}
                />
              </div>
            ),
        },
      ]}
    />
  )
}
