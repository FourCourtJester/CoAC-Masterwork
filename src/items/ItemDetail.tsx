import { useItemData } from '../data/ItemDataContext.tsx'
import { rollStats } from '../data/randomEnchant.ts'
import { STAT_LABELS, type Item, type StatKey } from '../data/schema.ts'
import { GameText } from './GameText.tsx'
import { ItemTooltip } from './ItemTooltip.tsx'
import { SourceList } from './SourceList.tsx'

/** Tooltip plus sources for one item. */
export function ItemDetail({ item }: { item: Item }) {
  const { mapsById, file } = useItemData()
  const random = item.randomEnchant
  const rolls = random ? (random.kind === 'property' ? file.randomEnchants : file.randomSuffixes)[random.group] : undefined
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
                  {random?.kind === 'suffix' ? (
                    (Object.entries(rollStats(r, file.enchantments, random.factor)) as [StatKey, number][])
                      .map(([k, v]) => `+${v} ${STAT_LABELS[k]}`)
                      .join(', ') || 'Values unknown for this item'
                  ) : (
                    r.enchantments.map((e) => <GameText key={e} text={file.enchantments[e]?.text ?? `enchantment ${e}`} />)
                  )}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {random?.kind === 'suffix' && !rolls && (
        <p className="muted small">Random suffix rolls need ItemRandomSuffix.dbc and RandPropPoints.dbc.</p>
      )}
      <h3>Sources</h3>
      <SourceList sources={item.sources} mapsById={mapsById} />
      <p className="muted small">Item ID {item.id}</p>
    </article>
  )
}
