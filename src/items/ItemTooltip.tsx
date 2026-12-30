import { use } from 'react'
import {
  BONDING_LABELS,
  DAMAGE_SCHOOLS,
  inventoryTypeName,
  SOCKET_LABELS,
  SPELL_TRIGGER_LABELS,
  subclassName,
} from '../data/labels.ts'
import { REPUTATION_RANKS, type Enchant, type Item } from '../../coac-spellbook/schema/schema.ts'
import { statLines } from '../data/statOrder.ts'
import { GameText } from './GameText.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { UpcomingNote, UpcomingTag } from './Upcoming.tsx'
import { sourceSummary } from './sourceSummary.ts'
import { dps } from '../browser/query.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { equipText, statLineText } from './statText.ts'
import { WornSetsContext } from './wornSets.ts'

/** An item known only from the data's references: a material, token or set piece. */
export interface ItemRefInfo {
  id: number
  name: string
  quality?: number
  icon?: string
  /** How many are needed, for materials and tokens. */
  count?: number
}

/**
 * The tooltip for a material or token: the full tooltip when the item is in the data (gear used as
 * a material), otherwise its icon, name and how many are needed.
 */
export function RefTooltip({ info }: { info: ItemRefInfo }) {
  const { itemsById } = useItemData()
  const item = itemsById.get(info.id)
  return (
    <div className="tooltip-with-icon">
      {item ? null : <ItemIcon icon={info.icon} quality={info.quality} size="large" />}
      {item ? (
        <ItemTooltip item={item} />
      ) : (
        <div className="tooltip">
          <div className={`tooltip-name${info.quality !== undefined ? ` q${info.quality}` : ''}`}>{info.name}</div>
          {info.count !== undefined && <div>{info.count} needed</div>}
          <div className="tooltip-muted">Item ID {info.id}</div>
        </div>
      )}
    </div>
  )
}

/** An in-game style tooltip for an item. */
export function ItemTooltip({ item, enchant }: { item: Item; enchant?: Enchant }) {
  const { file, itemsById, mapsById } = useItemData()
  const source = sourceSummary(item, mapsById)
  const set = item.itemSet ? file.itemSets[item.itemSet] : undefined
  const worn = use(WornSetsContext)
  const wornCount = (item.itemSet && worn?.counts.get(item.itemSet)) || 0
  // Core stats and resistances are white lines above Item Level; green stats are "Equip:" lines.
  const lines = statLines(item.stats, item.resistances)
  const white = lines.filter((l) => l.kind !== 'green')
  const green = lines.flatMap((l) => (l.kind === 'green' ? [l] : []))
  const subclass = subclassName(item.class, item.subclass)

  return (
    <div className="tooltip-with-icon">
      <ItemIcon icon={item.icon} quality={item.quality} size="large" />
      <div className="tooltip">
        <div className={`tooltip-name q${item.quality}`}>{item.name}</div>
        {item.tag && <ItemTag tag={item.tag} />}
        <UpcomingNote of={item} />
        {BONDING_LABELS[item.bonding] && <div>{BONDING_LABELS[item.bonding]}</div>}
        {item.maxCount === 1 && <div>Unique</div>}
        <div className="tooltip-split">
          <span>{inventoryTypeName(item.inventoryType)}</span>
          {subclass && <span>{subclass}</span>}
        </div>
        {item.damage?.map((d, i) => (
          <div key={i} className={i === 0 ? 'tooltip-split' : undefined}>
            <span>
              {i > 0 && '+ '}
              {Math.round(d.min)} - {Math.round(d.max)} {DAMAGE_SCHOOLS[d.school]} Damage
            </span>
            {i === 0 && item.delay ? <span>Speed {(item.delay / 1000).toFixed(2)}</span> : null}
          </div>
        ))}
        {item.damage?.length ? <div>({dps(item).toFixed(1)} damage per second)</div> : null}
        {item.armor ? <div>{item.armor} Armor</div> : null}
        {item.block ? <div>{item.block} Block</div> : null}
        {white.map((line) => (
          <div key={line.kind === 'resistance' ? line.school : line.stat}>{statLineText(line)}</div>
        ))}
        {item.randomEnchant && <div className="tooltip-green">&lt;Random enchantment&gt;</div>}
        {/* The game shows an enchant in green under the stats. */}
        {enchant && (
          <div className="tooltip-green">
            {enchant.text} <UpcomingTag of={enchant} />
          </div>
        )}
        {item.sockets?.map((color, i) => (
          <div key={i} className="tooltip-muted">
            {SOCKET_LABELS[color] ?? 'Socket'}
          </div>
        ))}
        {item.socketBonus ? (
          <div className="tooltip-muted">
            Socket Bonus:{' '}
            <GameText text={file.enchantments[item.socketBonus]?.text ?? `enchantment ${item.socketBonus}`} />
          </div>
        ) : null}
        {item.requiredLevel > 1 && <div>Requires Level {item.requiredLevel}</div>}
        {item.reputation && (
          <div>
            Requires {file.factions[item.reputation.faction] ?? 'reputation'} - {REPUTATION_RANKS[item.reputation.rank]}
          </div>
        )}
        <div className="tooltip-ilvl">Item Level {item.itemLevel}</div>
        {green.map((line) => (
          <div key={line.stat} className="tooltip-green">
            Equip: {equipText(line.stat, line.value)}
          </div>
        ))}
        {item.spells?.map((s) => (
          <div key={`${s.trigger}:${s.id}`} className="tooltip-green">
            {SPELL_TRIGGER_LABELS[s.trigger] ?? 'Effect'}:{' '}
            {file.spells[s.id] ? (
              <GameText text={file.spells[s.id]!} />
            ) : (
              <span className="tooltip-muted">spell {s.id}</span>
            )}
          </div>
        ))}
        {item.scalingStatDistribution ? <div className="tooltip-muted">Stats scale with level</div> : null}
        {set && (
          <div className="tooltip-set">
            <div className="tooltip-desc">
              {set.name} ({wornCount}/{set.items.length})
            </div>
            {set.items.map((id) => {
              const name = itemsById.get(id)?.name ?? file.itemRefs[id]?.name ?? `Item ${id}`
              return (
                <div key={id} className={`${worn?.names.has(name) ? 'tooltip-set-worn' : 'tooltip-muted'} tooltip-indent`}>
                  {name}
                </div>
              )
            })}
            {set.bonuses.map((b, i) => (
              <div key={i} className={b.pieces <= wornCount ? 'tooltip-green' : 'tooltip-muted'}>
                ({b.pieces}) Set:{' '}
                {file.spells[b.spell] ? <GameText text={file.spells[b.spell]!} /> : `spell ${b.spell}`}
              </div>
            ))}
          </div>
        )}
        {item.description && (
          <div className="tooltip-desc">
            "<GameText text={item.description} />"
          </div>
        )}
        <div className="tooltip-footer">
          <span className="tooltip-id">ID {item.id}</span>
          {source.label && <span className="tooltip-muted"> - {source.detail ? `${source.label}, ${source.detail}` : source.label}</span>}
        </div>
      </div>
    </div>
  )
}

/** CoAC's item category (Heroic Dungeon, Worldforged) as a green line under the name, as BisBeard shows it. */
export function ItemTag({ tag }: { tag: NonNullable<Item['tag']> }) {
  return (
    <div className="tooltip-tag" style={tag.color ? { color: tag.color } : undefined}>
      {tag.text}
    </div>
  )
}
