import type { Consumable } from '../../coac-spellbook/schema/schema.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { COAC_DOMAIN, coaItemUrl } from '../data/links.ts'
import { Icon } from '../ui/icons.tsx'
import { useConsumableClasses } from './ConsumableTooltip.tsx'
import { consumableSummary } from './consumableText.ts'
import { rowCostParts } from './cost.ts'
import { CostParts } from './CostParts.tsx'
import { useItemTooltip } from './HoverTooltip.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { sourceSummary } from './sourceSummary.ts'
import { UpcomingTag } from './Upcoming.tsx'

/** The column labels over consumable rows, in the same columns as the rows (an enchant list's, with a level). */
export function ConsumableRowsHeader() {
  return (
    <div className="item-list-header enchant-list-header enchant-list-scored" aria-hidden="true">
      <span className="col-icon" />
      <span className="sort-button col-name">Name</span>
      <span className="sort-button col-score">Level</span>
      <span className="sort-button col-source">Source</span>
      <span className="sort-button col-cost">Cost</span>
    </div>
  )
}

/** Consumables as rows, like the enchants': icon, name, what it gives, its level, and where it comes from and for what. */
export function ConsumableRows({ consumables, label }: { consumables: Consumable[]; label: string }) {
  const { file, mapsById } = useItemData()
  const tooltip = useItemTooltip()
  const classesOf = useConsumableClasses()
  return (
    <ul className="enchant-list enchant-list-scored consumable-rows" aria-label={label}>
      {consumables.map((c) => {
        const source = sourceSummary(c, mapsById)
        const classes = classesOf(c)
        return (
          <li key={c.id} className="enchant-row-wrap">
            <div className="enchant-row" {...tooltip.bindConsumable(c)}>
              <span className="item-row-icon">
                <ItemIcon icon={c.icon} quality={c.quality} />
              </span>
              <span className={`enchant-row-name q${c.quality}`}>{c.name}</span>
              <span className="enchant-row-text">
                <UpcomingTag of={c} />
                {classes.map((k) => (
                  <span key={k.name} className="consumable-class" style={{ color: k.color }}>
                    {k.name} only
                  </span>
                ))}
                {consumableSummary(c)}
              </span>
              <span className="consumable-row-level">
                {(c.requiredLevel ?? 0) > 1 && (
                  <>
                    <span className="consumable-level-word">Level </span>
                    {c.requiredLevel}
                  </>
                )}
              </span>
              <span className="enchant-row-source">{source.label}</span>
              <span className="enchant-row-place">{source.detail}</span>
              <span className="enchant-row-cost">
                <CostParts parts={rowCostParts(source.type, c.sources, undefined, file)} compact />
              </span>
            </div>
            <a
              className="item-row-link"
              href={coaItemUrl(c.id)}
              target="_blank"
              rel="noopener noreferrer"
              data-tip={`View on ${COAC_DOMAIN}`}
              aria-label={`${c.name} on ${COAC_DOMAIN}`}
            >
              <Icon name="external" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}
