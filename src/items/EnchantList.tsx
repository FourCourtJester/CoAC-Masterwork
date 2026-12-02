import { useItemData } from '../data/ItemDataContext.tsx'
import type { Enchant } from '../data/schema.ts'
import { rowCostParts } from './cost.ts'
import { CostParts } from './CostParts.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { sourceSummary } from './sourceSummary.ts'
import { type ItemScore, ScoreCell } from '../browser/ItemList.tsx'
import { enchantItem } from '../planner/enchants.ts'

/** The icon shown for enchants that have none, and for the gear slots' enchant buttons. */
export const ENCHANT_ICON = 'Trade_Engraving'

/** "Enchanting 300", for enchants only an enchanter can use (rings). */
function requirement(enchant: Enchant): string | undefined {
  return enchant.requiredSkill ? `Requires ${enchant.requiredSkill.profession} (${enchant.requiredSkill.rank})` : undefined
}

/** The enchant's text, with the text of the spells it adds when the text is only their name. */
export function enchantDescription(enchant: Enchant, spells: Record<number, string | undefined>): string {
  const extra = (enchant.spells ?? []).map((id) => spells[id]).filter((t): t is string => !!t)
  return extra.length ? `${enchant.text}: ${extra.join(' ')}` : enchant.text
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
}: {
  enchants: Enchant[]
  selectedId?: number
  onSelect?: (enchant: Enchant) => void
  score?: (enchant: Enchant) => ItemScore
}) {
  const { file, mapsById } = useItemData()
  return (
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
            <span className="enchant-row-text" title={description}>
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
        return onSelect ? (
          <button
            key={enchant.id}
            type="button"
            role="option"
            aria-selected={enchant.id === selectedId}
            className="enchant-row"
            onClick={() => onSelect(enchant)}
          >
            {content}
          </button>
        ) : (
          <div key={enchant.id} role="option" aria-selected={false} className="enchant-row">
            {content}
          </div>
        )
      })}
    </div>
  )
}
