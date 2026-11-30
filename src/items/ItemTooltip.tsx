import {
  BONDING_LABELS,
  DAMAGE_SCHOOLS,
  inventoryTypeName,
  SOCKET_LABELS,
  SPELL_TRIGGER_LABELS,
  subclassName,
} from '../data/labels.ts'
import { RESISTANCES, type Item, type StatKey } from '../data/schema.ts'
import { GameText } from './GameText.tsx'
import { dps } from '../browser/query.ts'
import { useItemData } from '../data/ItemDataContext.tsx'
import { equipText, PRIMARY_STATS } from './statText.ts'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** An in-game style tooltip for an item. */
export function ItemTooltip({ item }: { item: Item }) {
  const { file, itemsById } = useItemData()
  const set = item.itemSet ? file.itemSets[item.itemSet] : undefined
  const stats = Object.entries(item.stats) as [StatKey, number][]
  const primary = stats.filter(([k]) => PRIMARY_STATS.includes(k))
  const secondary = stats.filter(([k]) => !PRIMARY_STATS.includes(k))
  const subclass = subclassName(item.class, item.subclass)

  return (
    <div className="tooltip">
      <div className={`tooltip-name q${item.quality}`}>{item.name}</div>
      {item.tag && <ItemTag tag={item.tag} />}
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
      {primary.map(([k, v]) => (
        <div key={k}>
          {v > 0 ? '+' : ''}
          {v} {capitalize(k)}
        </div>
      ))}
      {RESISTANCES.map((r) =>
        item.resistances?.[r] ? (
          <div key={r}>
            +{item.resistances[r]} {capitalize(r)} Resistance
          </div>
        ) : null,
      )}
      {item.randomEnchant && <div className="tooltip-green">&lt;Random enchantment&gt;</div>}
      {item.sockets?.map((color, i) => (
        <div key={i} className="tooltip-muted">
          {SOCKET_LABELS[color] ?? 'Socket'}
        </div>
      ))}
      {item.socketBonus ? (
        <div className="tooltip-muted">
          Socket Bonus: <GameText text={file.enchantments[item.socketBonus]?.text ?? `enchantment ${item.socketBonus}`} />
        </div>
      ) : null}
      {item.requiredLevel > 1 && <div>Requires Level {item.requiredLevel}</div>}
      <div className="tooltip-ilvl">Item Level {item.itemLevel}</div>
      {secondary.map(([k, v]) => (
        <div key={k} className="tooltip-green">
          Equip: {equipText(k, v)}
        </div>
      ))}
      {item.spells?.map((s) => (
        <div key={`${s.trigger}:${s.id}`} className="tooltip-green">
          {SPELL_TRIGGER_LABELS[s.trigger] ?? 'Effect'}:{' '}
          {file.spells[s.id] ? <GameText text={file.spells[s.id]!} /> : <span className="tooltip-muted">spell {s.id}</span>}
        </div>
      ))}
      {item.scalingStatDistribution ? <div className="tooltip-muted">Stats scale with level</div> : null}
      {set && (
        <div className="tooltip-set">
          <div className="tooltip-desc">
            {set.name} (0/{set.items.length})
          </div>
          {set.items.map((id) => (
            <div key={id} className="tooltip-muted tooltip-indent">
              {itemsById.get(id)?.name ?? `Item ${id}`}
            </div>
          ))}
          {set.bonuses.map((b) => (
            <div key={b.pieces} className="tooltip-muted">
              ({b.pieces}) Set: {file.spells[b.spell] ? <GameText text={file.spells[b.spell]!} /> : `spell ${b.spell}`}
            </div>
          ))}
        </div>
      )}
      {item.description && (
        <div className="tooltip-desc">
          "<GameText text={item.description} />"
        </div>
      )}
    </div>
  )
}

/** CoA's item category label, in its own colour when it has one. */
export function ItemTag({ tag }: { tag: NonNullable<Item['tag']> }) {
  return (
    <span className="item-tag" style={tag.color ? { background: tag.color, borderColor: tag.color, color: '#fff' } : undefined}>
      {tag.text}
    </span>
  )
}
