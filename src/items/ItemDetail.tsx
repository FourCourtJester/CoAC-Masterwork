import { useItemData } from '../data/ItemDataContext.tsx'
import type { Item } from '../data/schema.ts'
import { GameText } from './GameText.tsx'
import { ItemTooltip } from './ItemTooltip.tsx'
import { SourceList } from './SourceList.tsx'

/** Tooltip plus sources for one item. */
export function ItemDetail({ item }: { item: Item }) {
  const { mapsById, file } = useItemData()
  const rolls = item.randomEnchant?.kind === 'property' ? file.randomEnchants[item.randomEnchant.group] : undefined
  return (
    <article className="item-detail">
      <ItemTooltip item={item} />
      {rolls && (
        <details className="rolls">
          <summary>
            {rolls.length} possible random enchant{rolls.length === 1 ? '' : 's'}
          </summary>
          <ul>
            {rolls.map((r) => (
              <li key={r.suffix + r.enchantments.join()}>
                <span className="roll-suffix">
                  {item.name} {r.suffix}
                </span>
                <span className="roll-chance">{r.chance < 1 ? r.chance.toFixed(2) : r.chance.toFixed(1)}%</span>
                <span className="roll-effect">
                  {r.enchantments.map((e) => (
                    <GameText key={e} text={file.enchantments[e]?.text ?? `enchantment ${e}`} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {item.randomEnchant?.kind === 'suffix' && (
        <p className="muted small">Random suffix: the possible rolls scale with item level and aren't listed yet.</p>
      )}
      <h3>Sources</h3>
      <SourceList sources={item.sources} mapsById={mapsById} />
      <p className="muted small">Item ID {item.id}</p>
    </article>
  )
}
