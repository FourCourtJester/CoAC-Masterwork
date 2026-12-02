import { Fragment } from 'react'
import { type CostPart, formatMoney } from './cost.ts'
import { useItemTooltip } from './HoverTooltip.tsx'
import { ItemIcon } from './ItemIcon.tsx'

/**
 * A cost as icons: each material or token as its icon and count, money in the game's coin
 * colours. `compact` (the list rows) leaves out item names, which show on hover.
 */
export function CostParts({ parts, compact = false }: { parts: CostPart[]; compact?: boolean }) {
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {!compact && i > 0 && ', '}
          <Part part={part} compact={compact} />
        </Fragment>
      ))}
    </>
  )
}

function Part({ part, compact }: { part: CostPart; compact: boolean }) {
  const tooltip = useItemTooltip()
  if (part.kind === 'item') {
    return (
      <span className="cost-item" {...tooltip.bindRef(part)}>
        <ItemIcon icon={part.icon} quality={part.quality} size="small" alt={compact ? part.name : ''} />
        <span className="cost-count">{part.count}</span>
        {!compact && <span className={part.quality !== undefined ? `q${part.quality}` : undefined}> {part.name}</span>}
      </span>
    )
  }
  if (part.kind === 'money') return <Money copper={part.copper} />
  return <span className="cost-text">{part.text}</span>
}

/** "12g 50s" with each coin in its colour. */
export function Money({ copper }: { copper: number }) {
  const parts = formatMoney(copper).split(' ')
  return (
    <span className="money" data-tip={formatMoney(copper)}>
      {parts.map((p) => (
        <span key={p} className={`coin coin-${p.at(-1)}`}>
          {p}
        </span>
      ))}
    </span>
  )
}
