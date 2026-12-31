import { useItemData } from '../data/ItemDataContext.tsx'
import type { Enchant } from '../../coac-spellbook/schema/schema.ts'
import { rowCostParts } from './cost.ts'
import { CostParts } from './CostParts.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { UpcomingTag } from './Upcoming.tsx'
import { sourceSummary } from './sourceSummary.ts'
import { type ItemScore, ScoreCell } from '../browser/ItemList.tsx'
import { enchantItem } from '../planner/enchants.ts'
import { COAC_DOMAIN, coaItemUrl, enchantItemId } from '../data/links.ts'
import { Icon } from '../ui/icons.tsx'
import { useItemTooltip } from './HoverTooltip.tsx'
import { ENCHANT_ICON, enchantDescription, enchantRequirement } from './EnchantTooltip.tsx'

export { ENCHANT_ICON, enchantDescription } from './EnchantTooltip.tsx'

/** The column labels over enchant rows, in the same columns as the rows. */
export function EnchantListHeader({ scored }: { scored?: boolean }) {
  return (
    <div className={`item-list-header enchant-list-header${scored ? ' enchant-list-scored' : ''}`} aria-hidden="true">
      <span className="col-icon" />
      <span className="sort-button col-name">Name</span>
      {scored && <span className="sort-button col-score">Score</span>}
      <span className="sort-button col-source">Source</span>
      <span className="sort-button col-cost">Cost</span>
    </div>
  )
}

/**
 * Enchants as rows: icon, name and what it gives, where it comes from and what it costs, and a
 * score from the stat weights. Lists are short (a slot takes a few dozen), so every row renders.
 */
export function EnchantList({
  enchants,
  selectedId,
  onSelect,
  score,
  header = true,
}: {
  enchants: Enchant[]
  selectedId?: number
  onSelect?: (enchant: Enchant) => void
  score?: (enchant: Enchant) => ItemScore
  /** Whether to label the columns; a page of several lists labels them once above them all. */
  header?: boolean
}) {
  const { file, mapsById } = useItemData()
  const tooltip = useItemTooltip()
  return (
    <>
      {header && <EnchantListHeader scored={!!score} />}
      <div className={`enchant-list${score ? ' enchant-list-scored' : ''}`} role="listbox" aria-label="Enchants">
        {enchants.map((enchant) => {
          const pseudo = enchantItem(enchant)
          const source = sourceSummary(pseudo, mapsById)
          const needs = enchantRequirement(enchant)
          const content = (
            <>
              <span className="item-row-icon">
                <ItemIcon icon={enchant.icon ?? ENCHANT_ICON} />
              </span>
              <span className="enchant-row-name">{enchant.name}</span>
              <span className="enchant-row-text">
                <UpcomingTag of={enchant} />
                {/* A text that only repeats the name (Studded Spurs) says nothing: the description does. */}
                {enchant.text === enchant.name ? enchantDescription(enchant, file.spells) : enchant.text}
                {/* The tooltip says what the star means. */}
                {enchant.partial && <span className="enchant-row-partial"> *</span>}
              </span>
              <span className="enchant-row-source">
                {source.label}
              </span>
              <span className="enchant-row-place">{needs ?? source.detail}</span>
              <span className="enchant-row-cost">
                <CostParts parts={rowCostParts(source.type, enchant.sources, undefined, file)} compact />
              </span>
              {score && <ScoreCell score={score(enchant)} />}
            </>
          )
          const row = onSelect ? (
            <button
              type="button"
              role="option"
              aria-selected={enchant.id === selectedId}
              className="enchant-row"
              {...tooltip.bindEnchant(enchant)}
              onClick={() => onSelect(enchant)}
            >
              {content}
            </button>
          ) : (
            <div role="option" aria-selected={false} className="enchant-row" {...tooltip.bindEnchant(enchant)}>
              {content}
            </div>
          )
          const linked = enchantItemId(enchant)
          // The link sits beside the row, at its right edge: a link can't go inside a button.
          return (
            <div key={enchant.id} className="enchant-row-wrap">
              {row}
              {linked !== undefined && (
                <a
                  className="item-row-link"
                  href={coaItemUrl(linked)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-tip={`View on ${COAC_DOMAIN}`}
                  aria-label={`${enchant.name} on ${COAC_DOMAIN}`}
                >
                  <Icon name="external" />
                </a>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
