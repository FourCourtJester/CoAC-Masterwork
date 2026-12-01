import { Fragment } from 'react'
import { type CostPart, formatMoney } from './cost.ts'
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
  if (part.kind === 'item') {
    return (
      <span className="cost-item" title={`${part.count}× ${part.name}`}>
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
    <span className="money" title={formatMoney(copper)}>
      {parts.map((p) => (
        <span key={p} className={`coin coin-${p.at(-1)}`}>
          {p}
        </span>
      ))}
    </span>
  )
}
