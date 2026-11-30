import { useItemData } from '../data/ItemDataContext.tsx'
import type { Item } from '../data/schema.ts'
import { ItemTooltip } from './ItemTooltip.tsx'
import { SourceList } from './SourceList.tsx'

/** Tooltip plus sources for one item. */
export function ItemDetail({ item }: { item: Item }) {
  const { mapsById } = useItemData()
  return (
    <article className="item-detail">
      <ItemTooltip item={item} />
      <h3>Sources</h3>
      <SourceList sources={item.sources} mapsById={mapsById} />
      <p className="muted small">Item ID {item.id}</p>
    </article>
  )
}
