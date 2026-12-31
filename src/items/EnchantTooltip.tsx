import type { Enchant } from '../../coac-spellbook/schema/schema.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { enchantItem, enchantSlots } from '../planner/enchants.ts'
import { GameText } from './GameText.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { UpcomingNote } from './Upcoming.tsx'
import { sourceSummary } from './sourceSummary.ts'

/** The icon shown for enchants that have none, and for the gear slots' enchant buttons. */
export const ENCHANT_ICON = 'Trade_Engraving'

/** "Requires Enchanting (300)", for enchants only an enchanter can use (rings). */
export function enchantRequirement(enchant: Enchant): string | undefined {
  return enchant.requiredSkill ? `Requires ${enchant.requiredSkill.profession} (${enchant.requiredSkill.rank})` : undefined
}

/**
 * What the enchant does in words: the game's text for the spell that applies it ("Permanently
 * enchant a melee weapon to increase Agility by 15."). Data without it gives the enchant's own text,
 * with the text of the spells it adds when the text is only their name.
 */
export function enchantDescription(enchant: Enchant, spells: Record<number, string | undefined>): string {
  if (enchant.description) return enchant.description
  const extra = (enchant.spells ?? []).map((id) => spells[id]).filter((t): t is string => !!t)
  return extra.length ? `${enchant.text}: ${extra.join(' ')}` : enchant.text
}

/**
 * An in-game style tooltip for an enchant, like an item's: its name, the slots it goes on, what it
 * gives in green, the game's description in gold, what it needs, and where it comes from.
 */
export function EnchantTooltip({ enchant }: { enchant: Enchant }) {
  const { file, mapsById } = useItemData()
  const source = sourceSummary(enchantItem(enchant), mapsById)
  const slots = enchantSlots(enchant)
  const description = enchantDescription(enchant, file.spells)
  const needs = enchantRequirement(enchant)
  return (
    <div className="tooltip-with-icon">
      <ItemIcon icon={enchant.icon ?? ENCHANT_ICON} quality={1} size="large" />
      <div className="tooltip">
        <div className="tooltip-name">{enchant.name}</div>
        <UpcomingNote of={enchant} />
        {slots.length > 0 && <div>{slots.join(', ')}</div>}
        {enchant.text !== enchant.name && <div className="tooltip-green">{enchant.text}</div>}
        {description !== enchant.text && (
          <div className="tooltip-desc tooltip-gap">
            <GameText text={description} />
          </div>
        )}
        {enchant.partial && <div className="tooltip-muted tooltip-gap">Only part of this enchant counts in the totals.</div>}
        {needs && <div className="tooltip-gap">{needs}</div>}
        {enchant.requiredLevel ? <div>Requires Level {enchant.requiredLevel}</div> : null}
        <div className="tooltip-footer">
          <span className="tooltip-id">ID {enchant.id}</span>
          {source.label && <span className="tooltip-muted"> - {source.detail ? `${source.label}, ${source.detail}` : source.label}</span>}
        </div>
      </div>
    </div>
  )
}
