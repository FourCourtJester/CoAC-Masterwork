import type { Consumable } from '../../coac-spellbook/schema/schema.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { maskAllows } from '../planner/build.ts'
import { CONSUMABLE_KINDS } from './consumableText.ts'
import { GameText } from './GameText.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { sourceSummary } from './sourceSummary.ts'
import { UpcomingNote } from './Upcoming.tsx'

/** The classes a consumable is only for (the Ranger's weapon coatings), or none when it's for everyone. */
export function useConsumableClasses(): (consumable: Consumable) => { name: string; color?: string }[] {
  const { file } = useItemData()
  return ({ classMask }) => (classMask === undefined ? [] : (file.characters?.classes ?? []).filter((c) => maskAllows(classMask, c.id)))
}

/** An in-game style tooltip for a consumable: its name, kind, the game's whole text, what it needs and its source. */
export function ConsumableTooltip({ consumable }: { consumable: Consumable }) {
  const { mapsById } = useItemData()
  const classes = useConsumableClasses()(consumable)
  const source = sourceSummary(consumable, mapsById)
  return (
    <div className="tooltip-with-icon">
      <ItemIcon icon={consumable.icon} quality={consumable.quality} size="large" />
      <div className="tooltip">
        <div className={`tooltip-name q${consumable.quality}`}>{consumable.name}</div>
        <UpcomingNote of={consumable} />
        <div>{CONSUMABLE_KINDS.find((k) => k.key === consumable.kind)?.one}</div>
        {classes.length > 0 && (
          <div>
            Classes:{' '}
            {classes.map((c, i) => (
              <span key={c.name}>
                {i > 0 && ', '}
                <span style={{ color: c.color }}>{c.name}</span>
              </span>
            ))}
          </div>
        )}
        {(consumable.requiredLevel ?? 0) > 1 && <div>Requires Level {consumable.requiredLevel}</div>}
        <div className="tooltip-green tooltip-gap">
          <GameText text={consumable.text} />
        </div>
        <div className="tooltip-footer">
          <span className="tooltip-id">ID {consumable.id}</span>
          {source.label && <span className="tooltip-muted"> - {source.detail ? `${source.label}, ${source.detail}` : source.label}</span>}
        </div>
      </div>
    </div>
  )
}
