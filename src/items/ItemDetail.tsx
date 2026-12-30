import { useItemData } from '../data/ItemDataContext.tsx'
import { formatChance } from '../data/labels.ts'
import { COAC_DOMAIN, coaItemUrl } from '../data/links.ts'
import { rollStats } from '../../coac-spellbook/schema/randomEnchant.ts'
import type { Item, RandomEnchantOption, Resistance } from '../../coac-spellbook/schema/schema.ts'
import { statLines } from '../data/statOrder.ts'
import { statLineText } from './statText.ts'
import { GameText } from './GameText.tsx'
import { ItemTooltip } from './ItemTooltip.tsx'
import { SourceList } from './SourceList.tsx'

/** Tooltip plus sources for one item. */
export function ItemDetail({ item }: { item: Item }) {
  const { mapsById, file, preview } = useItemData()
  const random = item.randomEnchant
  const added = preview?.shown ? preview.sources.get(item.id) : undefined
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
                <span className="roll-chance">{formatChance(r.chance)}</span>
                <span className="roll-effect">
                  <RollEffect option={r} factor={random?.kind === 'suffix' ? random.factor : undefined} />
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
      <SourceList sources={item.sources} mapsById={mapsById} file={file} reputation={item.reputation} />
      {preview && added && (
        <>
          <h3 className="sources-added">
            Added with {preview.name} <span className="upcoming-tag">Upcoming</span>
          </h3>
          <SourceList sources={added} mapsById={mapsById} file={file} />
        </>
      )}
      <p className="item-meta muted small">
        <span>Item ID {item.id}</span>
        <a href={coaItemUrl(item.id)} target="_blank" rel="noopener noreferrer">
          View on {COAC_DOMAIN} ↗
        </a>
      </p>
    </article>
  )
}

/**
 * What one random roll gives, in the standard stat order. Uses the enchantments' structured stats
 * where they exist, and their game text for anything else (equip spells).
 */
function RollEffect({ option, factor }: { option: RandomEnchantOption; factor?: number }) {
  const { file } = useItemData()
  const stats = rollStats(option, file.enchantments, factor)
  const resistances: Partial<Record<Resistance, number>> = {}
  const textOnly: string[] = []
  for (const id of option.enchantments) {
    const ench = file.enchantments[id]
    if (!ench) continue
    for (const [school, v] of Object.entries(ench.resistances ?? {}) as [Resistance, number][]) {
      resistances[school] = (resistances[school] ?? 0) + v
    }
    if (!ench.stats && !ench.resistances) textOnly.push(ench.text)
  }
  const lines = statLines(stats, resistances)
  if (!lines.length && !textOnly.length) return <>{factor === undefined ? 'Unknown effect' : 'Values unknown for this item'}</>
  return (
    <>
      {lines.map(statLineText).join(', ')}
      {textOnly.map((t, i) => (
        <span key={i}>
          {(lines.length || i) > 0 && ', '}
          <GameText text={t} />
        </span>
      ))}
    </>
  )
}
