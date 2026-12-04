import { useItemData } from '../data/ItemDataContext.tsx'
import type { Enchant } from '../data/schema.ts'
import { rowCostParts } from './cost.ts'
import { CostParts } from './CostParts.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { sourceSummary } from './sourceSummary.ts'
import { type ItemScore, ScoreCell } from '../browser/ItemList.tsx'
import { enchantItem } from '../planner/enchants.ts'
import { coaItemUrl, enchantItemId } from '../data/links.ts'
import { Icon } from '../ui/icons.tsx'

/** The icon shown for enchants that have none, and for the gear slots' enchant buttons. */
export const ENCHANT_ICON = 'Trade_Engraving'

/** "Enchanting 300", for enchants only an enchanter can use (rings). */
function requirement(enchant: Enchant): string | undefined {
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
  return (
    <>
      {header && <EnchantListHeader scored={!!score} />}
      <div className={`enchant-list${score ? ' enchant-list-scored' : ''}`} role="listbox" aria-label="Enchants">
        {enchants.map((enchant) => {
          const pseudo = enchantItem(enchant)
          const source = sourceSummary(pseudo, mapsById)
          const needs = requirement(enchant)
          const description = enchantDescription(enchant, file.spells)
          const content = (
            <>
              <span className="item-row-icon">
                <ItemIcon icon={enchant.icon ?? ENCHANT_ICON} />
              </span>
              <span className="enchant-row-name">{enchant.name}</span>
              <span className="enchant-row-text" data-tip={description}>
                {enchant.text}
                {enchant.partial && (
                  <span className="enchant-row-partial" data-tip="Only part of this enchant counts in the totals">
                    {' '}
                    *
                  </span>
                )}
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
              onClick={() => onSelect(enchant)}
            >
              {content}
            </button>
          ) : (
            <div role="option" aria-selected={false} className="enchant-row">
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
                  data-tip="View on coa-core.cc"
                  aria-label={`${enchant.name} on coa-core.cc`}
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
